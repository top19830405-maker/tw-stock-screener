import type { StockSummary } from './types';

export function isNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

export function fmtNum(v: number | null | undefined, digits = 2): string {
  if (!isNum(v)) return '--';
  return v.toLocaleString('zh-TW', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function fmtPrice(v: number | null | undefined): string {
  if (!isNum(v)) return '--';
  const d = v >= 1000 ? 0 : v >= 100 ? 1 : 2;
  return fmtNum(v, d);
}

export function fmtSigned(v: number | null | undefined, digits = 2, suffix = ''): string {
  if (!isNum(v)) return '--';
  const absStr = fmtNum(Math.abs(v), digits);
  const sign = v > 0 ? '+' : v < 0 ? '-' : '';
  return `${sign}${absStr}${suffix}`;
}

export function fmtPct(v: number | null | undefined, digits = 1, signed = false): string {
  if (!isNum(v)) return '--';
  return signed ? fmtSigned(v, digits, '%') : `${fmtNum(v, digits)}%`;
}

export function fmtRevBillions(revThousands: number | null | undefined): string {
  if (!isNum(revThousands)) return '--';
  const billions = revThousands / 1e5;
  return `${fmtNum(billions, Math.abs(billions) >= 100 ? 1 : 2)} 億`;
}

export function fmtMarketCap(capBillions: number | null | undefined): string {
  if (!isNum(capBillions)) return '--';
  if (capBillions >= 10000) {
    return `${fmtNum(capBillions / 10000, 2)} 兆`;
  }
  return `${fmtNum(capBillions, 0)} 億`;
}

export function fmtLots(lots: number | null | undefined, signed = false): string {
  if (!isNum(lots)) return '--';
  const abs = Math.abs(lots);
  const sign = signed ? (lots > 0 ? '+' : lots < 0 ? '-' : '') : lots < 0 ? '-' : '';
  if (abs >= 10000) {
    return `${sign}${(abs / 10000).toFixed(1)}萬`;
  }
  return `${sign}${Math.round(abs).toLocaleString('zh-TW')}`;
}

export function twColor(v: number | null | undefined): string {
  if (!isNum(v) || v === 0) return 'text-slate-500';
  return v > 0 ? 'text-tw-up' : 'text-tw-down';
}

export function twBadge(v: number | null | undefined): string {
  if (!isNum(v) || v === 0) return 'bg-slate-100 text-slate-600';
  return v > 0 ? 'bg-tw-up-soft text-tw-up' : 'bg-tw-down-soft text-tw-down';
}

export function fmtDateTime(iso: string | undefined): string {
  if (!iso) return '--';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('zh-TW', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function exportStocksCsv(stocks: StockSummary[], tradeDate: string): void {
  const headers = [
    '市值排名',
    '代號',
    '名稱',
    '族群',
    '產業別',
    '市值(億)',
    '收盤價',
    '漲跌幅(%)',
    '成交量(張)',
    '殖利率(%)',
    '本益比',
    '股價淨值比',
    '最新月營收YoY(%)',
    '最新月營收MoM(%)',
    '累計營收YoY(%)',
    '近4季EPS',
    '單季EPS YoY(%)',
    '毛利率(%)',
    '營益率(%)',
    '年化ROE(%)',
    '負債比(%)',
    '外資買賣超(張)',
    '投信買賣超(張)',
    '三大法人合計(張)',
  ];

  const rows = stocks.map((s) =>
    [
      s.rank,
      s.code,
      s.name,
      s.sector,
      s.industry,
      s.marketCap,
      s.close,
      s.changePct,
      s.volume,
      s.dividendYield ?? '',
      s.pe ?? '',
      s.pb ?? '',
      s.revYoY ?? '',
      s.revMoM ?? '',
      s.cumRevYoY ?? '',
      s.ttmEps ?? '',
      s.epsYoY ?? '',
      s.grossMargin ?? '',
      s.opMargin ?? '',
      s.roe ?? '',
      s.debtRatio ?? '',
      s.foreignNet ?? '',
      s.trustNet ?? '',
      s.instNet ?? '',
    ]
      .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
      .join(','),
  );

  const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tw-top200-screener-${tradeDate || 'latest'}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
