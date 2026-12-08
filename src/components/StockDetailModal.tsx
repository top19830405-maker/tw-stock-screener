import { useEffect, useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CircleAlert, ExternalLink, Star, TrendingUp, BarChart3, X } from 'lucide-react';
import {
  fmtLots,
  fmtMarketCap,
  fmtNum,
  fmtPct,
  fmtPrice,
  fmtRevBillions,
  fmtSigned,
  twBadge,
  twColor,
} from '../format';
import { useStockDetail } from '../hooks';
import type { MonthlyRevenuePoint, QuarterlyEpsPoint, StockSummary } from '../types';

interface Props {
  stock: StockSummary | null;
  starred: boolean;
  onToggleStar: (code: string) => void;
  onClose: () => void;
}

function RevenueChart({ data }: { data: MonthlyRevenuePoint[] }) {
  const rows = useMemo(
    () =>
      data.slice(-12).map((d) => ({
        ...d,
        label: d.month.slice(2).replace('-', '/'),
        revB: Number((d.revenue / 1e5).toFixed(2)),
      })),
    [data],
  );
  const hasYoY = useMemo(() => rows.some((r) => r.yoy !== null), [rows]);

  if (rows.length === 0) {
    return (
      <div className="flex h-44 items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-400">
        暫無近 12 個月官方營收資料
      </div>
    );
  }

  return (
    <div className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 10, fill: '#64748b' }}
            tickLine={false}
            axisLine={{ stroke: '#e2e8f0' }}
            minTickGap={14}
          />
          <YAxis
            yAxisId="rev"
            orientation="left"
            width={42}
            tick={{ fontSize: 10, fill: '#64748b' }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v: number) => (Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${Math.round(v)}`)}
          />
          {hasYoY && (
            <YAxis
              yAxisId="yoy"
              orientation="right"
              width={40}
              tick={{ fontSize: 10, fill: '#94a3b8' }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v: number) => `${Math.round(v)}%`}
            />
          )}
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as MonthlyRevenuePoint;
              return (
                <div className="rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-lg">
                  <p className="mb-1 font-semibold text-slate-800">{p.month}</p>
                  <div className="space-y-0.5 tabular-nums">
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-500">月營收</span>
                      <span className="font-semibold text-slate-900">
                        {fmtRevBillions(p.revenue)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-500">年增 YoY</span>
                      <span className={`font-semibold ${twColor(p.yoy)}`}>
                        {fmtPct(p.yoy, 1, true)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-500">月增 MoM</span>
                      <span className={`font-medium ${twColor(p.mom)}`}>
                        {fmtPct(p.mom, 1, true)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            }}
          />
          {hasYoY && (
            <ReferenceLine yAxisId="yoy" y={0} stroke="#cbd5e1" strokeDasharray="3 3" />
          )}
          <Bar
            yAxisId="rev"
            dataKey="revB"
            fill="#3b82f6"
            fillOpacity={0.85}
            radius={[4, 4, 0, 0]}
            maxBarSize={20}
            isAnimationActive={false}
          />
          {hasYoY && (
            <Line
              yAxisId="yoy"
              type="monotone"
              dataKey="yoy"
              stroke="#dc2626"
              strokeWidth={2}
              dot={{ r: 2.5, fill: '#dc2626', strokeWidth: 0 }}
              connectNulls
              isAnimationActive={false}
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

function EpsChart({ data }: { data: QuarterlyEpsPoint[] }) {
  const rows = useMemo(
    () =>
      data.slice(-8).map((d) => ({
        ...d,
        label: d.quarter.replace(/^20/, ''),
      })),
    [data],
  );

  if (rows.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-400">
        暫無近 8 季單季 EPS 歷史資料（不以推估值替代）
      </div>
    );
  }

  return (
    <div className="h-44 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 10, fill: '#64748b' }}
            tickLine={false}
            axisLine={{ stroke: '#e2e8f0' }}
          />
          <YAxis
            width={40}
            tick={{ fontSize: 10, fill: '#64748b' }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v: number) => (Math.abs(v) >= 10 ? `${Math.round(v)}` : v.toFixed(1))}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as QuarterlyEpsPoint;
              return (
                <div className="rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-lg">
                  <p className="mb-1 font-semibold text-slate-800">{p.quarter}</p>
                  <div className="space-y-0.5 tabular-nums">
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-500">單季 EPS</span>
                      <span className={`font-semibold ${twColor(p.eps)}`}>
                        {fmtNum(p.eps, 2)} 元
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-500">年增 YoY</span>
                      <span className={`font-medium ${twColor(p.yoy)}`}>
                        {fmtPct(p.yoy, 1, true)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            }}
          />
          <ReferenceLine y={0} stroke="#94a3b8" strokeDasharray="3 3" />
          <Bar dataKey="eps" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false}>
            {rows.map((entry) => (
              <Cell
                key={entry.quarter}
                fill={entry.eps >= 0 ? '#dc2626' : '#059669'}
                fillOpacity={0.9}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StockDetailModal({ stock, starred, onToggleStar, onClose }: Props) {
  const { detail, loading, error } = useStockDetail(stock?.code ?? null);

  useEffect(() => {
    if (!stock) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [stock, onClose]);

  if (!stock) return null;

  const metrics = [
    {
      label: '現金殖利率',
      value: fmtPct(stock.dividendYield, 2),
      sub: 'TWSE 官方',
      cls:
        stock.dividendYield !== null && stock.dividendYield >= 4.5
          ? 'text-amber-600'
          : 'text-slate-900',
    },
    {
      label: '本益比 (PE)',
      value: stock.pe !== null ? `${fmtNum(stock.pe, 1)} 倍` : '--',
      sub: '虧損不計',
      cls: 'text-slate-900',
    },
    {
      label: '股價淨值比 (PB)',
      value: stock.pb !== null ? `${fmtNum(stock.pb, 2)} 倍` : '--',
      sub: detail?.nav ? `淨值 ${fmtNum(detail.nav, 1)}` : '淨值倍數',
      cls: 'text-slate-900',
    },
    {
      label: '近 4 季 EPS',
      value: stock.ttmEps !== null ? `${fmtNum(stock.ttmEps, 2)} 元` : '--',
      sub: stock.cumEps !== null ? `今年累計 ${fmtNum(stock.cumEps, 2)}` : 'TTM 累計',
      cls: stock.ttmEps !== null && stock.ttmEps < 0 ? 'text-tw-down' : 'text-slate-900',
    },
    {
      label: '毛利率 / 營益率',
      value:
        stock.grossMargin !== null
          ? `${fmtNum(stock.grossMargin, 1)}% / ${fmtNum(stock.opMargin, 1)}%`
          : '--',
      sub: stock.netMargin !== null ? `淨利率 ${fmtNum(stock.netMargin, 1)}%` : '金融業不適用',
      cls: 'text-slate-900',
    },
    {
      label: '年化 ROE / 負債比',
      value:
        stock.roe !== null
          ? `${fmtNum(stock.roe, 1)}%`
          : '--',
      sub: stock.debtRatio !== null ? `負債比 ${fmtNum(stock.debtRatio, 1)}%` : '資產結構',
      cls: stock.roe !== null && stock.roe >= 15 ? 'text-tw-up' : 'text-slate-900',
    },
    {
      label: '月營收 YoY / MoM',
      value: `${fmtPct(stock.revYoY, 1, true)}`,
      sub: `MoM ${fmtPct(stock.revMoM, 1, true)}・累計 ${fmtPct(stock.cumRevYoY, 1, true)}`,
      cls: twColor(stock.revYoY),
    },
    {
      label: '日成交量 / 市值',
      value: `${fmtLots(stock.volume)} 張`,
      sub: `市值 ${fmtMarketCap(stock.marketCap)} (#${stock.rank})`,
      cls: 'text-slate-900',
    },
    {
      label: '三大法人買賣超',
      value: `${fmtLots(stock.instNet, true)} 張`,
      sub: `外資 ${fmtLots(stock.foreignNet, true)}・投信 ${fmtLots(stock.trustNet, true)}`,
      cls: twColor(stock.instNet),
    },
  ];

  const externalLinks = [
    {
      label: 'Goodinfo 台灣股市',
      url: `https://goodinfo.tw/tw/StockDetail.asp?STOCK_ID=${stock.code}`,
    },
    {
      label: 'Yahoo 奇摩股市',
      url: `https://tw.stock.yahoo.com/quote/${stock.code}.TW`,
    },
    {
      label: '玩股網 WantGoo',
      url: `https://www.wantgoo.com/stock/${stock.code}`,
    },
    {
      label: '公開資訊觀測站',
      url: `https://mops.twse.com.tw/mops/#/web/t05st10_ifrs`,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="stock-detail-title"
        className="relative flex max-h-[92dvh] w-full max-w-2xl flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-center pt-2.5 sm:hidden">
          <span className="h-1 w-10 rounded-full bg-slate-300" />
        </div>

        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 pb-3 pt-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="stock-detail-title" className="text-lg font-bold text-slate-900">
                {stock.name}
              </h2>
              <span className="text-sm font-semibold tabular-nums text-slate-500">
                {stock.code}
              </span>
              <button
                type="button"
                onClick={() => onToggleStar(stock.code)}
                aria-label={starred ? '移出自選股' : '加入自選股'}
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                  starred
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                }`}
              >
                <Star className={`h-3 w-3 ${starred ? 'fill-amber-500 text-amber-500' : ''}`} />
                {starred ? '已收藏' : '加入自選'}
              </button>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="rounded-md bg-slate-900 px-1.5 py-0.5 font-semibold text-white">
                市值 #{stock.rank}
              </span>
              <span className="rounded-md bg-blue-50 px-1.5 py-0.5 font-semibold text-blue-700">
                {stock.sector}
              </span>
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600">
                {stock.industry}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-start gap-2">
            <div className="text-right tabular-nums">
              <div className={`text-xl font-bold leading-tight ${twColor(stock.change)}`}>
                {fmtPrice(stock.close)}
              </div>
              <span
                className={`mt-1 inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${twBadge(
                  stock.changePct,
                )}`}
              >
                {fmtSigned(stock.change, stock.close >= 100 ? 1 : 2)} (
                {fmtPct(stock.changePct, 2, true)})
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉詳情"
              className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 pb-6 pt-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {metrics.map((m) => (
              <div
                key={m.label}
                className="rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2"
              >
                <p className="truncate text-[11px] font-medium text-slate-500">{m.label}</p>
                <p className={`mt-0.5 truncate text-[14px] font-bold tabular-nums ${m.cls}`}>
                  {m.value}
                </p>
                <p className="mt-0.5 truncate text-[10px] text-slate-400">{m.sub}</p>
              </div>
            ))}
          </div>

          {detail?.revNote && (
            <div className="rounded-xl border border-blue-100 bg-blue-50/60 px-3.5 py-2.5 text-xs text-blue-900">
              <span className="font-semibold">最新營收備註（{stock.latestRevMonth}）：</span>
              {detail.revNote}
            </div>
          )}

          {loading ? (
            <div className="space-y-3">
              <div className="h-48 animate-pulse rounded-2xl bg-slate-100" />
              <div className="h-44 animate-pulse rounded-2xl bg-slate-100" />
            </div>
          ) : error ? (
            <div className="flex items-start gap-2 rounded-2xl border border-red-100 bg-red-50 p-3.5 text-xs text-red-700">
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">無法載入歷史圖表</p>
                <p className="mt-0.5">{error}</p>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              <section className="rounded-2xl border border-slate-100 bg-white p-3.5 shadow-sm">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <TrendingUp className="h-4 w-4 text-blue-600" />
                    <h3 className="text-sm font-bold text-slate-900">近 12 個月營收與 YoY（MOPS 官方）</h3>
                  </div>
                  {stock.latestRev !== null && (
                    <span className="text-[11px] font-medium tabular-nums text-slate-500">
                      {stock.latestRevMonth}：{fmtRevBillions(stock.latestRev)}
                    </span>
                  )}
                </div>
                <RevenueChart data={detail?.monthlyRevenue ?? []} />
              </section>

              <section className="rounded-2xl border border-slate-100 bg-white p-3.5 shadow-sm">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <BarChart3 className="h-4 w-4 text-red-500" />
                    <h3 className="text-sm font-bold text-slate-900">近 8 季單季 EPS 趨勢</h3>
                  </div>
                  {stock.latestEps !== null && (
                    <span className="text-[11px] font-medium tabular-nums text-slate-500">
                      {stock.latestEpsQuarter}：{fmtNum(stock.latestEps, 2)} 元
                    </span>
                  )}
                </div>
                <EpsChart data={detail?.quarterlyEps ?? []} />
              </section>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {externalLinks.map((link) => (
              <a
                key={link.label}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100"
              >
                {link.label}
                <ExternalLink className="h-3 w-3 text-slate-400" />
              </a>
            ))}
          </div>

          <p className="text-center text-[11px] text-slate-400">
            資料均來自臺灣證券交易所 (TWSE)、公開資訊觀測站 (MOPS) 與 FinMind 公開財報，僅供研究參考，不構成投資建議。
          </p>
        </div>
      </div>
    </div>
  );
}
