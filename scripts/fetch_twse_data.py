#!/usr/bin/env python3
"""
Fetch 100% real Taiwan stock market data for the Top 200 TWSE listed stocks by market cap.

Official data sources (zero synthetic/estimated values):
- TWSE OpenAPI:
  - STOCK_DAY_ALL: daily price, change, trade volume & value
  - BWIBBU_ALL: PE, PB, dividend yield
  - t187ap03_L: issued shares (for exact market cap) & company metadata
  - t187ap05_L: latest monthly revenue, YoY, MoM, cumulative YoY
  - t187ap14_L: latest cumulative income statement & EPS (all sectors)
  - t187ap17_L: gross margin, operating margin, net margin
  - t187ap07_L_{ci,fh,basi,bd,ins}: balance sheet (debt ratio, equity -> annualized ROE)
- TWSE RWD API:
  - T86: daily institutional investor net buy/sell (foreign, investment trust, dealer)
- MOPS (Public Information Observatory):
  - t21sc03_{roc_year}_{month}_{0,1}.html: 12-month real historical monthly revenue
- FinMind API (cached by latest reported quarter):
  - TaiwanStockFinancialStatements: 8-quarter real single-quarter EPS history
"""

from __future__ import annotations

import json
import os
import re
import ssl
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
PUBLIC_DATA_DIR = ROOT_DIR / "public" / "data"
DETAILS_DIR = PUBLIC_DATA_DIR / "details"
CACHE_DIR = ROOT_DIR / "data_cache"
MOPS_CACHE_FILE = CACHE_DIR / "mops_rev_cache.json"
EPS_CACHE_FILE = CACHE_DIR / "eps_cache.json"

TAIPEI_TZ = timezone(timedelta(hours=8))
TOP_N = 200

# Group 30+ official TWSE industries into 9 intuitive macro sectors for diversification
INDUSTRY_TO_SECTOR: dict[str, str] = {
    "半導體業": "半導體",
    "電腦及週邊設備業": "AI/電子硬體",
    "電子零組件業": "AI/電子硬體",
    "其他電子業": "AI/電子硬體",
    "光電業": "AI/電子硬體",
    "電子通路業": "AI/電子硬體",
    "通信網路業": "通信/雲端",
    "資訊服務業": "通信/雲端",
    "數位雲端": "通信/雲端",
    "金融保險業": "金融保險",
    "航運業": "航運交通",
    "電機機械": "電機/重電綠能",
    "電器電纜": "電機/重電綠能",
    "綠能環保": "電機/重電綠能",
    "塑膠工業": "傳產原物料",
    "鋼鐵工業": "傳產原物料",
    "水泥工業": "傳產原物料",
    "化學工業": "傳產原物料",
    "油電燃氣業": "傳產原物料",
    "橡膠工業": "傳產原物料",
    "玻璃陶瓷": "傳產原物料",
    "造紙工業": "傳產原物料",
    "生技醫療業": "生技醫療",
    "食品工業": "消費/民生營建",
    "貿易百貨": "消費/民生營建",
    "紡織纖維": "消費/民生營建",
    "運動休閒": "消費/民生營建",
    "汽車工業": "消費/民生營建",
    "建材營造": "消費/民生營建",
    "觀光餐旅": "消費/民生營建",
    "居家生活": "消費/民生營建",
    "其他": "消費/民生營建",
}

SSL_CTX = ssl.create_default_context()
SSL_CTX.check_hostname = False
SSL_CTX.verify_mode = ssl.CERT_NONE


def parse_float(val: Any) -> float | None:
    if val is None:
        return None
    s = str(val).strip().replace(",", "").replace("%", "")
    if not s or s in ("-", "--", "N/A", "NaN", "不適用", "null", "None"):
        return None
    try:
        num = float(s)
        if num != num:  # NaN
            return None
        return num
    except ValueError:
        return None


def round_opt(val: float | None, digits: int = 2) -> float | None:
    if val is None:
        return None
    return round(val, digits)


def http_get(url: str, timeout: int = 25, retries: int = 3) -> bytes:
    headers = {
        "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept": "application/json, text/html, */*",
    }
    last_err: Exception | None = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=timeout, context=SSL_CTX) as resp:
                return resp.read()
        except Exception as err:
            last_err = err
            if attempt < retries - 1:
                time.sleep(1.2 * (attempt + 1))
    raise RuntimeError(f"GET failed for {url}: {last_err}")


def fetch_json(url: str, timeout: int = 25) -> Any:
    raw = http_get(url, timeout=timeout)
    return json.loads(raw.decode("utf-8"))


def roc_date_to_iso(roc_str: str) -> str | None:
    """Convert '1151207' -> '2026-12-07'."""
    s = re.sub(r"\D", "", str(roc_str or ""))
    if len(s) == 7:
        y = int(s[:3]) + 1911
        return f"{y:04d}-{s[3:5]}-{s[5:7]}"
    if len(s) == 8:
        return f"{s[:4]}-{s[4:6]}-{s[6:8]}"
    return None


def roc_ym_to_iso(roc_ym: str) -> str | None:
    """Convert '11510' -> '2026-10'."""
    s = re.sub(r"\D", "", str(roc_ym or ""))
    if len(s) == 5:
        y = int(s[:3]) + 1911
        return f"{y:04d}-{s[3:5]}"
    if len(s) == 6:
        return f"{s[:4]}-{s[4:6]}"
    return None


class MopsRevTableParser(HTMLParser):
    """Parse MOPS t21sc03 monthly revenue HTML tables."""

    def __init__(self) -> None:
        super().__init__()
        self.in_tr = False
        self.in_td = False
        self.current_row: list[str] = []
        self.current_cell: list[str] = []
        self.rows: list[list[str]] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        t = tag.lower()
        if t == "tr":
            self.in_tr = True
            self.current_row = []
        elif t == "td" and self.in_tr:
            self.in_td = True
            self.current_cell = []

    def handle_endtag(self, tag: str) -> None:
        t = tag.lower()
        if t == "td" and self.in_td:
            self.in_td = False
            text = "".join(self.current_cell).replace("\xa0", "").strip()
            self.current_row.append(text)
        elif t == "tr" and self.in_tr:
            self.in_tr = False
            if len(self.current_row) >= 8:
                self.rows.append(self.current_row)

    def handle_data(self, data: str) -> None:
        if self.in_td:
            self.current_cell.append(data)


def fetch_mops_month(year: int, month: int) -> dict[str, dict[str, Any]]:
    """Fetch official MOPS monthly revenue for all TWSE domestic (_0) and KY (_1) stocks."""
    roc_year = year - 1911
    result: dict[str, dict[str, Any]] = {}
    for market_type in (0, 1):
        url = f"https://mopsov.twse.com.tw/nas/t21/sii/t21sc03_{roc_year}_{month}_{market_type}.html"
        try:
            raw = http_get(url, timeout=20, retries=2)
        except Exception as err:
            print(f"  [warn] MOPS {year}-{month:02d} type={market_type} failed: {err}")
            continue
        html = raw.decode("big5", errors="ignore")
        parser = MopsRevTableParser()
        parser.feed(html)
        for row in parser.rows:
            code = row[0].strip()
            if not (len(code) == 4 and code.isdigit()):
                continue
            rev = parse_float(row[2])
            if rev is None:
                continue
            mom = parse_float(row[5])
            yoy = parse_float(row[6])
            cum_yoy = parse_float(row[9]) if len(row) > 9 else None
            # Some MOPS tables omit YoY if last year was 0, compute from col 2 & col 4 if possible
            if yoy is None:
                last_yr = parse_float(row[4])
                if last_yr and last_yr > 0:
                    yoy = round((rev - last_yr) / last_yr * 100.0, 2)
            if mom is None:
                last_mo = parse_float(row[3])
                if last_mo and last_mo > 0:
                    mom = round((rev - last_mo) / last_mo * 100.0, 2)
            result[code] = {
                "revenue": int(round(rev)),
                "yoy": round_opt(yoy, 2),
                "mom": round_opt(mom, 2),
                "cumYoY": round_opt(cum_yoy, 2),
            }
    return result


def get_last_n_months(latest_ym: str, count: int = 12) -> list[tuple[int, int, str]]:
    """Return list of (year, month, 'YYYY-MM') ending at latest_ym, oldest first."""
    y, m = map(int, latest_ym.split("-"))
    months: list[tuple[int, int, str]] = []
    for _ in range(count):
        months.append((y, m, f"{y:04d}-{m:02d}"))
        m -= 1
        if m == 0:
            m = 12
            y -= 1
    months.reverse()
    return months


def load_json_file(path: Path) -> dict[str, Any]:
    if path.exists():
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}


def save_json_file(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def fetch_t86_institutional() -> tuple[str | None, dict[str, dict[str, int]]]:
    """Fetch TWSE T86 daily institutional buy/sell (in lots / 張)."""
    url = "https://www.twse.com.tw/rwd/zh/fund/T86?response=json&selectType=ALLBUT0999"
    try:
        payload = fetch_json(url, timeout=20)
    except Exception as err:
        print(f"  [warn] T86 fetch failed: {err}")
        return None, {}
    if payload.get("stat") != "OK":
        print(f"  [warn] T86 stat={payload.get('stat')}")
        return None, {}

    t86_date = roc_date_to_iso(payload.get("date", ""))
    result: dict[str, dict[str, int]] = {}
    for row in payload.get("data", []):
        if len(row) < 19:
            continue
        code = str(row[0]).strip()
        if not (len(code) == 4 and code.isdigit()):
            continue
        f1 = parse_float(row[4]) or 0.0
        f2 = parse_float(row[7]) or 0.0
        foreign_net = int(round((f1 + f2) / 1000.0))
        trust_net = int(round((parse_float(row[10]) or 0.0) / 1000.0))
        dealer_net = int(round((parse_float(row[11]) or 0.0) / 1000.0))
        total_net = int(round((parse_float(row[18]) or 0.0) / 1000.0))
        result[code] = {
            "foreignNet": foreign_net,
            "trustNet": trust_net,
            "dealerNet": dealer_net,
            "instNet": total_net,
        }
    return t86_date, result


def fetch_balance_sheets() -> dict[str, dict[str, float | None]]:
    """Fetch TWSE official balance sheets across all 5 industry templates."""
    result: dict[str, dict[str, float | None]] = {}
    for suffix in ("ci", "fh", "basi", "bd", "ins"):
        url = f"https://openapi.twse.com.tw/v1/opendata/t187ap07_L_{suffix}"
        try:
            rows = fetch_json(url, timeout=20)
        except Exception as err:
            print(f"  [warn] Balance sheet t187ap07_L_{suffix} failed: {err}")
            continue
        for row in rows:
            code = str(row.get("公司代號", "")).strip()
            if not code:
                continue
            assets = parse_float(row.get("資產總計") or row.get("資產總額"))
            liab = parse_float(row.get("負債總計") or row.get("負債總額"))
            equity = parse_float(row.get("權益總計") or row.get("權益總額"))
            nav = parse_float(row.get("每股參考淨值"))
            debt_ratio = None
            if assets and assets > 0 and liab is not None:
                debt_ratio = round(liab / assets * 100.0, 2)
            result[code] = {
                "assets": assets,
                "liabilities": liab,
                "equity": equity,
                "debtRatio": debt_ratio,
                "nav": round_opt(nav, 2),
            }
    return result


def date_to_quarter(date_str: str) -> str | None:
    """Convert '2026-09-30' -> '2026Q3'."""
    m = re.match(r"^(\d{4})-(\d{2})-\d{2}$", date_str.strip())
    if not m:
        return None
    year = int(m.group(1))
    month = int(m.group(2))
    q = (month - 1) // 3 + 1
    return f"{year}Q{q}"


def fetch_finmind_eps(code: str, start_date: str, token: str | None) -> list[dict[str, Any]] | None:
    """Fetch real single-quarter EPS history from FinMind for one stock."""
    params = {
        "dataset": "TaiwanStockFinancialStatements",
        "data_id": code,
        "start_date": start_date,
    }
    if token:
        params["token"] = token
    url = "https://api.finmindtrade.com/api/v4/data?" + urllib.parse.urlencode(params)
    try:
        payload = fetch_json(url, timeout=15)
    except Exception:
        return None
    if payload.get("status") != 200:
        return None
    rows = payload.get("data", [])
    q_map: dict[str, float] = {}
    for row in rows:
        if row.get("type") == "EPS":
            q = date_to_quarter(str(row.get("date", "")))
            val = parse_float(row.get("value"))
            if q and val is not None:
                q_map[q] = round(val, 2)
    if not q_map:
        return []
    ordered_qs = sorted(q_map.keys())
    series: list[dict[str, Any]] = []
    for q in ordered_qs:
        y = int(q[:4])
        qn = q[4:]
        prev_q = f"{y - 1}{qn}"
        eps_val = q_map[q]
        yoy = None
        if prev_q in q_map and q_map[prev_q] > 0:
            yoy = round((eps_val - q_map[prev_q]) / q_map[prev_q] * 100.0, 2)
        series.append({"quarter": q, "eps": eps_val, "yoy": yoy})
    return series[-8:]


def main() -> int:
    print("1/6 Fetching official TWSE OpenAPI tables...")
    stock_day_list = fetch_json("https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL")
    bwibbu_list = fetch_json("https://openapi.twse.com.tw/v1/exchangeReport/BWIBBU_ALL")
    company_list = fetch_json("https://openapi.twse.com.tw/v1/opendata/t187ap03_L")
    rev_latest_list = fetch_json("https://openapi.twse.com.tw/v1/opendata/t187ap05_L")
    income_list = fetch_json("https://openapi.twse.com.tw/v1/opendata/t187ap14_L")
    margin_list = fetch_json("https://openapi.twse.com.tw/v1/opendata/t187ap17_L")

    day_map = {str(r.get("Code", "")).strip(): r for r in stock_day_list}
    val_map = {str(r.get("Code", "")).strip(): r for r in bwibbu_list}
    rev_map = {str(r.get("公司代號", "")).strip(): r for r in rev_latest_list}
    inc_map = {str(r.get("公司代號", "")).strip(): r for r in income_list}
    mgn_map = {str(r.get("公司代號", "")).strip(): r for r in margin_list}

    print("2/6 Fetching official TWSE balance sheets & T86 institutional flow...")
    bs_map = fetch_balance_sheets()
    t86_date, t86_map = fetch_t86_institutional()

    # Determine trade date & latest revenue month
    sample_day = day_map.get("2330") or (stock_day_list[0] if stock_day_list else {})
    trade_date = roc_date_to_iso(sample_day.get("Date", "")) or datetime.now(TAIPEI_TZ).strftime("%Y-%m-%d")

    sample_rev = rev_map.get("2330") or (rev_latest_list[0] if rev_latest_list else {})
    latest_rev_ym = roc_ym_to_iso(sample_rev.get("資料年月", "")) or datetime.now(TAIPEI_TZ).strftime("%Y-%m")
    print(f"    Trade date: {trade_date} | T86 date: {t86_date} | Latest revenue month: {latest_rev_ym}")

    # Select Top 200 TWSE listed common stocks by real Market Cap
    candidates: list[dict[str, Any]] = []
    for row in company_list:
        code = str(row.get("公司代號", "")).strip()
        if not (len(code) == 4 and code.isdigit() and not code.startswith("00") and not code.startswith("91")):
            continue
        d = day_map.get(code)
        if not d:
            continue
        close = parse_float(d.get("ClosingPrice"))
        shares = parse_float(row.get("已發行普通股數或TDR原股發行股數"))
        if not close or close <= 0 or not shares or shares <= 0:
            continue
        market_cap_b = (close * shares) / 1e8  # 億元
        industry = (
            (rev_map.get(code) or {}).get("產業別")
            or (inc_map.get(code) or {}).get("產業別")
            or "其他"
        ).strip()
        sector = INDUSTRY_TO_SECTOR.get(industry, "消費/民生營建")
        candidates.append(
            {
                "code": code,
                "name": str(row.get("公司簡稱") or d.get("Name") or code).strip(),
                "industry": industry,
                "sector": sector,
                "marketCap": round(market_cap_b, 1),
            }
        )

    candidates.sort(key=lambda x: x["marketCap"], reverse=True)
    top_stocks = candidates[:TOP_N]
    top_codes = [s["code"] for s in top_stocks]
    print(f"3/6 Selected Top {len(top_stocks)} TWSE stocks by market cap "
          f"(#1 {top_stocks[0]['name']} {top_stocks[0]['marketCap']}億 ~ "
          f"#{len(top_stocks)} {top_stocks[-1]['name']} {top_stocks[-1]['marketCap']}億)")

    # Fetch 12 months of real official MOPS monthly revenue (with cache)
    print("4/6 Fetching 12-month official MOPS monthly revenue (using cache for past months)...")
    mops_cache = load_json_file(MOPS_CACHE_FILE)
    target_months = get_last_n_months(latest_rev_ym, 12)
    mops_fetched_count = 0
    for y, m, ym in target_months:
        # Always refresh the latest month; reuse cache for historical months
        if ym not in mops_cache or ym == latest_rev_ym:
            print(f"    Fetching MOPS {ym}...")
            month_data = fetch_mops_month(y, m)
            if month_data:
                mops_cache[ym] = month_data
                mops_fetched_count += 1
            time.sleep(0.35)
    # Trim cache to keep last 14 months
    keep_yms = {ym for _, _, ym in get_last_n_months(latest_rev_ym, 14)}
    mops_cache = {k: v for k, v in mops_cache.items() if k in keep_yms}
    save_json_file(MOPS_CACHE_FILE, mops_cache)
    print(f"    MOPS monthly revenue ready ({mops_fetched_count} months freshly fetched).")

    # Fetch 8-quarter real EPS history from FinMind (cached by latest reported quarter)
    print("5/6 Updating 8-quarter real EPS history (FinMind, cached by quarter)...")
    eps_cache = load_json_file(EPS_CACHE_FILE)
    finmind_token = os.environ.get("FINMIND_TOKEN") or None
    # Start 3 years back to compute YoY for the last 8 quarters
    start_year = int(trade_date[:4]) - 3
    eps_start_date = f"{start_year}-01-01"

    finmind_calls = 0
    finmind_hits = 0
    finmind_rate_limited = False

    for idx, stock in enumerate(top_stocks, 1):
        code = stock["code"]
        inc = inc_map.get(code) or {}
        inc_year = parse_float(inc.get("年度"))
        inc_q = parse_float(inc.get("季別"))
        expected_q = f"{int(inc_year) + 1911}Q{int(inc_q)}" if (inc_year and inc_q) else None

        cached = eps_cache.get(code)
        needs_fetch = (
            not cached
            or not cached.get("quarterlyEps")
            or (expected_q and cached.get("latestQuarter") != expected_q)
        )
        if needs_fetch and not finmind_rate_limited:
            series = fetch_finmind_eps(code, eps_start_date, finmind_token)
            finmind_calls += 1
            if series is None:
                # Possible rate limit or transient error
                if finmind_calls > 10:
                    print(f"    [warn] FinMind returned error at call #{finmind_calls} ({code}); pausing further calls.")
                    finmind_rate_limited = True
            else:
                finmind_hits += 1
                eps_cache[code] = {
                    "latestQuarter": series[-1]["quarter"] if series else expected_q,
                    "quarterlyEps": series,
                }
            # Polite delay to avoid burst throttling
            time.sleep(0.18 if not finmind_token else 0.08)
            if finmind_calls % 50 == 0:
                print(f"    FinMind progress: {finmind_calls} calls ({idx}/{len(top_stocks)})...")

    save_json_file(EPS_CACHE_FILE, eps_cache)
    print(f"    EPS history ready (FinMind calls={finmind_calls}, updated={finmind_hits}, "
          f"total cached={sum(1 for c in top_codes if eps_cache.get(c, {}).get('quarterlyEps'))}/{len(top_codes)})")

    # Assemble final summary & detail JSONs
    print("6/6 Assembling public/data/stocks_summary.json & details/*.json...")
    PUBLIC_DATA_DIR.mkdir(parents=True, exist_ok=True)
    DETAILS_DIR.mkdir(parents=True, exist_ok=True)

    # Clean stale detail files not in top 200
    top_code_set = set(top_codes)
    for old_file in DETAILS_DIR.glob("*.json"):
        if old_file.stem not in top_code_set:
            old_file.unlink()

    summary_stocks: list[dict[str, Any]] = []
    sector_counts: dict[str, int] = defaultdict(int)
    eps_real_count = 0
    rev_real_count = 0

    for rank, base in enumerate(top_stocks, 1):
        code = base["code"]
        d = day_map[code]
        v = val_map.get(code) or {}
        r_latest = rev_map.get(code) or {}
        inc = inc_map.get(code) or {}
        mgn = mgn_map.get(code) or {}
        bs = bs_map.get(code) or {}
        inst = t86_map.get(code) or {}

        close = parse_float(d.get("ClosingPrice")) or 0.0
        change = parse_float(d.get("Change")) or 0.0
        prev_close = close - change
        change_pct = round(change / prev_close * 100.0, 2) if prev_close > 0 else 0.0
        volume_lots = int(round((parse_float(d.get("TradeVolume")) or 0.0) / 1000.0))
        trade_value_b = round((parse_float(d.get("TradeValue")) or 0.0) / 1e8, 2)

        pe = round_opt(parse_float(v.get("PEratio")), 2)
        if pe is not None and pe <= 0:
            pe = None
        pb = round_opt(parse_float(v.get("PBratio")), 2)
        if pb is not None and pb <= 0:
            pb = None
        div_yield = round_opt(parse_float(v.get("DividendYield")), 2)

        # Latest monthly revenue from TWSE t187ap05_L
        rev_ym = roc_ym_to_iso(r_latest.get("資料年月", "")) or latest_rev_ym
        latest_rev = parse_float(r_latest.get("營業收入-當月營收"))
        rev_yoy = round_opt(parse_float(r_latest.get("營業收入-去年同月增減(%)")), 2)
        rev_mom = round_opt(parse_float(r_latest.get("營業收入-上月比較增減(%)")), 2)
        cum_rev_yoy = round_opt(parse_float(r_latest.get("累計營業收入-前期比較增減(%)")), 2)
        rev_note = str(r_latest.get("備註") or "").strip()
        if rev_note in ("-", "無", "無。"):
            rev_note = ""

        # 12-month revenue history from MOPS
        monthly_rev: list[dict[str, Any]] = []
        for _, _, ym in target_months:
            rec = mops_cache.get(ym, {}).get(code)
            if rec:
                monthly_rev.append(
                    {
                        "month": ym,
                        "revenue": rec["revenue"],
                        "yoy": rec["yoy"],
                        "mom": rec["mom"],
                    }
                )
        # Ensure latest month from t187ap05_L is present if MOPS missed it
        if latest_rev is not None and (not monthly_rev or monthly_rev[-1]["month"] != rev_ym):
            monthly_rev.append(
                {
                    "month": rev_ym,
                    "revenue": int(round(latest_rev)),
                    "yoy": rev_yoy,
                    "mom": rev_mom,
                }
            )
        if monthly_rev:
            rev_real_count += 1

        # Margins & Balance Sheet & Annualized ROE
        gross_margin = round_opt(parse_float(mgn.get("毛利率(%)(營業毛利)/(營業收入)")), 2)
        op_margin = round_opt(parse_float(mgn.get("營業利益率(%)(營業利益)/(營業收入)")), 2)
        net_margin = round_opt(parse_float(mgn.get("稅後純益率(%)(稅後純益)/(營業收入)")), 2)
        debt_ratio = bs.get("debtRatio")

        inc_year = parse_float(inc.get("年度"))
        inc_q = parse_float(inc.get("季別"))
        inc_quarter_label = f"{int(inc_year) + 1911}Q{int(inc_q)}" if (inc_year and inc_q) else None
        cum_eps = round_opt(parse_float(inc.get("基本每股盈餘(元)")), 2)
        net_income = parse_float(inc.get("稅後淨利"))
        equity = bs.get("equity")
        roe = None
        if net_income is not None and equity and equity > 0 and inc_q and inc_q > 0:
            # Annualize cumulative net income / equity
            roe = round((net_income / equity) * (4.0 / inc_q) * 100.0, 2)

        # 8-quarter real EPS from FinMind cache
        q_eps_series: list[dict[str, Any]] = eps_cache.get(code, {}).get("quarterlyEps") or []
        latest_eps = None
        latest_eps_quarter = inc_quarter_label
        ttm_eps = None
        eps_yoy = None
        if q_eps_series:
            eps_real_count += 1
            latest_eps = q_eps_series[-1]["eps"]
            latest_eps_quarter = q_eps_series[-1]["quarter"]
            eps_yoy = q_eps_series[-1]["yoy"]
            if len(q_eps_series) >= 4:
                ttm_eps = round(sum(item["eps"] for item in q_eps_series[-4:]), 2)

        tier = "TOP50" if rank <= 50 else ("TOP100" if rank <= 100 else "TOP200")
        sector_counts[base["sector"]] += 1

        summary_item = {
            "rank": rank,
            "code": code,
            "name": base["name"],
            "industry": base["industry"],
            "sector": base["sector"],
            "tier": tier,
            "marketCap": base["marketCap"],
            "close": round(close, 2),
            "change": round(change, 2),
            "changePct": change_pct,
            "volume": volume_lots,
            "tradeValue": trade_value_b,
            "pe": pe,
            "pb": pb,
            "dividendYield": div_yield,
            "latestRevMonth": rev_ym,
            "latestRev": int(round(latest_rev)) if latest_rev is not None else None,
            "revYoY": rev_yoy,
            "revMoM": rev_mom,
            "cumRevYoY": cum_rev_yoy,
            "latestEpsQuarter": latest_eps_quarter,
            "latestEps": latest_eps,
            "cumEps": cum_eps,
            "ttmEps": ttm_eps,
            "epsYoY": eps_yoy,
            "grossMargin": gross_margin,
            "opMargin": op_margin,
            "netMargin": net_margin,
            "roe": roe,
            "debtRatio": debt_ratio,
            "foreignNet": inst.get("foreignNet"),
            "trustNet": inst.get("trustNet"),
            "dealerNet": inst.get("dealerNet"),
            "instNet": inst.get("instNet"),
        }
        summary_stocks.append(summary_item)

        detail_item = {
            "code": code,
            "name": base["name"],
            "industry": base["industry"],
            "sector": base["sector"],
            "revNote": rev_note,
            "nav": bs.get("nav"),
            "monthlyRevenue": monthly_rev,
            "quarterlyEps": q_eps_series,
        }
        save_json_file(DETAILS_DIR / f"{code}.json", detail_item)

    now_iso = datetime.now(TAIPEI_TZ).isoformat(timespec="seconds")
    summary_payload = {
        "updatedAt": now_iso,
        "tradeDate": trade_date,
        "t86Date": t86_date,
        "latestRevMonth": latest_rev_ym,
        "dataSource": (
            f"100% 真實公開資料：TWSE OpenAPI (股價/市值/估值/毛利/財報/法人) + "
            f"MOPS 公開資訊觀測站 (12月營收 {rev_real_count}/{len(summary_stocks)} 檔) + "
            f"FinMind (季EPS {eps_real_count}/{len(summary_stocks)} 檔)"
        ),
        "totalCount": len(summary_stocks),
        "sectorStats": [
            {"sector": k, "count": v}
            for k, v in sorted(sector_counts.items(), key=lambda item: item[1], reverse=True)
        ],
        "stocks": summary_stocks,
    }
    save_json_file(PUBLIC_DATA_DIR / "stocks_summary.json", summary_payload)
    print(f"Done! Wrote {len(summary_stocks)} stocks to {PUBLIC_DATA_DIR / 'stocks_summary.json'}")
    print("Sector breakdown:", dict(sector_counts))
    return 0


if __name__ == "__main__":
    sys.exit(main())
