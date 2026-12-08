import { useCallback, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Building2,
  CircleAlert,
  Coins,
  Download,
  Gem,
  Layers,
  LayoutGrid,
  RotateCcw,
  Search,
  SearchX,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  TrendingUp,
  X,
} from 'lucide-react';
import { FilterDrawer } from './components/FilterDrawer';
import { StockDetailModal } from './components/StockDetailModal';
import {
  exportStocksCsv,
  fmtDateTime,
  fmtLots,
  fmtMarketCap,
  fmtNum,
  fmtPct,
  fmtPrice,
  twBadge,
  twColor,
} from './format';
import { useStockSummary, useWatchlist } from './hooks';
import {
  STRATEGIES,
  STRATEGY_MAP,
  applyStrategyPreset,
  countActiveFilters,
  createCriteria,
  filterAndSortStocks,
  matchesCriteria,
} from './strategies';
import type { FilterCriteria, MarketTier, SortKey, SortOrder, StockSummary, StrategyId } from './types';

const TIER_TABS: { value: MarketTier; label: string }[] = [
  { value: 'ALL', label: '全部 200 大' },
  { value: 'TOP50', label: '前 50 大' },
  { value: 'TOP100', label: '51–100 大' },
  { value: 'TOP200', label: '101–200 大' },
  { value: 'WATCHLIST', label: '自選股' },
];

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'rank', label: '市值排名' },
  { key: 'dividendYield', label: '殖利率' },
  { key: 'pe', label: '本益比' },
  { key: 'pb', label: '淨值比' },
  { key: 'revYoY', label: '營收 YoY' },
  { key: 'revMoM', label: '營收 MoM' },
  { key: 'epsYoY', label: 'EPS YoY' },
  { key: 'grossMargin', label: '毛利率' },
  { key: 'roe', label: '年化 ROE' },
  { key: 'instNet', label: '法人買超' },
  { key: 'volume', label: '成交量' },
  { key: 'changePct', label: '漲跌幅' },
];

function StrategyIcon({ id, className }: { id: StrategyId; className?: string }) {
  switch (id) {
    case 'high_yield':
      return <Coins className={className} />;
    case 'rev_growth':
      return <TrendingUp className={className} />;
    case 'value':
      return <Gem className={className} />;
    case 'quality':
      return <ShieldCheck className={className} />;
    case 'inst_buy':
      return <Building2 className={className} />;
    case 'high_margin':
      return <Sparkles className={className} />;
    default:
      return <LayoutGrid className={className} />;
  }
}

export default function App() {
  const { data, loading, error, refetch } = useStockSummary();
  const watchlist = useWatchlist();

  const [criteria, setCriteria] = useState<FilterCriteria>(() => createCriteria('all'));
  const [sortKey, setSortKey] = useState<SortKey>('rank');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedStock, setSelectedStock] = useState<StockSummary | null>(null);

  const allStocks = data?.stocks ?? [];
  const sectorStats = data?.sectorStats ?? [];

  const tierScopedStocks = useMemo(() => {
    if (criteria.tier === 'ALL') return allStocks;
    if (criteria.tier === 'WATCHLIST') return allStocks.filter((s) => watchlist.set.has(s.code));
    return allStocks.filter((s) => s.tier === criteria.tier);
  }, [allStocks, criteria.tier, watchlist.set]);

  const strategyCounts = useMemo(() => {
    const counts: Record<string, number> = { all: tierScopedStocks.length };
    for (const s of STRATEGIES) {
      const preset = createCriteria(s.id);
      preset.tier = criteria.tier;
      preset.sectors = criteria.sectors;
      preset.excludedSectors = criteria.excludedSectors;
      counts[s.id] = allStocks.filter((st) => matchesCriteria(st, preset, watchlist.set)).length;
    }
    return counts;
  }, [allStocks, tierScopedStocks.length, criteria.tier, criteria.sectors, criteria.excludedSectors, watchlist.set]);

  const filteredStocks = useMemo(
    () => filterAndSortStocks(allStocks, criteria, sortKey, sortOrder, watchlist.set),
    [allStocks, criteria, sortKey, sortOrder, watchlist.set],
  );

  // Sector breakdown of current filtered result so user sees diversification at a glance
  const filteredSectorCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const st of filteredStocks) {
      map.set(st.sector, (map.get(st.sector) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [filteredStocks]);

  const activeFilterCount = useMemo(() => countActiveFilters(criteria), [criteria]);

  const handleSelectStrategy = useCallback((id: StrategyId) => {
    setCriteria((prev) => {
      const applied = applyStrategyPreset(prev, id);
      setSortKey(applied.sortKey);
      setSortOrder(applied.sortOrder);
      return applied.criteria;
    });
  }, []);

  const handleSortChange = useCallback(
    (key: SortKey) => {
      if (key === sortKey) {
        setSortOrder((o) => (o === 'desc' ? 'asc' : 'desc'));
      } else {
        setSortKey(key);
        setSortOrder(key === 'pe' || key === 'pb' || key === 'rank' ? 'asc' : 'desc');
      }
    },
    [sortKey],
  );

  const toggleSector = useCallback((sector: string) => {
    setCriteria((prev) => {
      const exists = prev.sectors.includes(sector);
      const sectors = exists
        ? prev.sectors.filter((s) => s !== sector)
        : [...prev.sectors, sector];
      return {
        ...prev,
        sectors,
        excludedSectors: prev.excludedSectors.filter((s) => s !== sector),
      };
    });
  }, []);

  const handleResetFilters = useCallback(() => {
    setCriteria((prev) => ({
      ...createCriteria('all'),
      tier: prev.tier,
    }));
    setSortKey(STRATEGY_MAP.all.defaultSortKey);
    setSortOrder(STRATEGY_MAP.all.defaultSortOrder);
  }, []);

  const handleResetAll = useCallback(() => {
    setCriteria(createCriteria('all'));
    setSortKey('rank');
    setSortOrder('asc');
  }, []);

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-slate-900">
      {/* Sticky Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto max-w-5xl px-4 pb-3 pt-3.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-center gap-2">
              <h1 className="text-[19px] font-bold tracking-tight text-slate-900">
                台股 200 大基本面選股
              </h1>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                每日自動更新・100% 真實資料
              </span>
            </div>
            {data && (
              <span className="text-[11px] tabular-nums text-slate-400">
                交易日 {data.tradeDate}・更新 {fmtDateTime(data.updatedAt)}
              </span>
            )}
          </div>

          {data?.dataSource && (
            <p
              title={data.dataSource}
              className="mt-1 truncate text-[10px] font-medium text-slate-500"
            >
              {data.dataSource}
            </p>
          )}

          <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={criteria.search}
                onChange={(e) => setCriteria((p) => ({ ...p, search: e.target.value }))}
                placeholder="搜尋代號、股名、族群或產業（如 2330、台積電、航運）"
                aria-label="搜尋股票"
                className="w-full rounded-xl border border-transparent bg-slate-100 py-2 pl-9 pr-9 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-slate-300 focus:bg-white focus:outline-none"
              />
              {criteria.search && (
                <button
                  type="button"
                  onClick={() => setCriteria((p) => ({ ...p, search: '' }))}
                  aria-label="清除搜尋"
                  className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div
              className="grid grid-cols-5 gap-1 rounded-xl bg-slate-100 p-1 sm:w-auto"
              role="tablist"
              aria-label="市值分層與自選股"
            >
              {TIER_TABS.map((tab) => {
                const active = criteria.tier === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setCriteria((p) => ({ ...p, tier: tab.value }))}
                    className={`rounded-lg px-2 py-1.5 text-[12px] font-medium whitespace-nowrap transition-all ${
                      active
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {tab.label}
                    {tab.value === 'WATCHLIST' && watchlist.codes.length > 0 && (
                      <span className="ml-1 text-[10px] font-bold text-amber-600">
                        {watchlist.codes.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-28 pt-4">
        {/* Sector Diversification Filter Bar */}
        {sectorStats.length > 0 && (
          <section aria-label="族群分散篩選" className="mb-4">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-600">
                <Layers className="h-3.5 w-3.5" />
                <span>九大族群分散篩選</span>
                <span className="text-[11px] font-normal text-slate-400">（可多選）</span>
              </div>
              {criteria.sectors.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCriteria((p) => ({ ...p, sectors: [] }))}
                  className="text-[11px] font-medium text-blue-600 hover:underline"
                >
                  顯示全部族群
                </button>
              )}
            </div>
            <div className="no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 py-0.5 sm:mx-0 sm:flex-wrap sm:px-0">
              <button
                type="button"
                onClick={() => setCriteria((p) => ({ ...p, sectors: [] }))}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-medium transition-all ${
                  criteria.sectors.length === 0
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                }`}
              >
                全部族群 ({allStocks.length})
              </button>
              {sectorStats.map(({ sector, count }) => {
                const active = criteria.sectors.includes(sector);
                const excluded = criteria.excludedSectors.includes(sector);
                return (
                  <button
                    key={sector}
                    type="button"
                    onClick={() => toggleSector(sector)}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-medium transition-all ${
                      active
                        ? 'bg-blue-600 text-white shadow-sm'
                        : excluded
                          ? 'border border-red-200 bg-red-50 text-red-400 line-through'
                          : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {sector}{' '}
                    <span className={active ? 'text-blue-100' : 'text-slate-400'}>({count})</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* 6 One-Click Strategies */}
        <section aria-label="一鍵精選策略" className="mb-5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-[13px] font-semibold tracking-wide text-slate-500">
              一鍵精選策略
            </h2>
            <button
              type="button"
              onClick={() => handleSelectStrategy('all')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium transition-all ${
                criteria.strategy === 'all' && activeFilterCount === 0
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              全部
              <span className="tabular-nums opacity-75">{loading ? '--' : strategyCounts.all}</span>
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {STRATEGIES.map((s) => {
              const active = criteria.strategy === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleSelectStrategy(s.id)}
                  className={`flex flex-col justify-between rounded-2xl border p-3.5 text-left transition-all active:scale-[0.98] ${
                    active
                      ? 'border-slate-900 bg-white shadow-sm ring-1 ring-slate-900'
                      : 'border-slate-200/80 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                        active ? s.activeBg : `${s.idleBg} ${s.idleText}`
                      }`}
                    >
                      <StrategyIcon id={s.id} className="h-4 w-4" />
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                        active ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {loading ? '--' : `${strategyCounts[s.id] ?? 0} 檔`}
                    </span>
                  </div>
                  <div className="mt-2.5">
                    <div className="text-[14px] font-bold text-slate-900">{s.title}</div>
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-400">{s.subtitle}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Results Header + Sort Bar + Export */}
        <section aria-label="篩選結果清單">
          <div className="mb-3 flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-slate-900 tabular-nums">
                {loading ? (
                  <span className="text-slate-400">載入最新台股資料中...</span>
                ) : (
                  <>
                    <span>
                      符合 <strong className="text-[15px]">{filteredStocks.length}</strong> 檔
                      <span className="ml-1 text-[12px] font-normal text-slate-400">
                        / 共 {allStocks.length} 檔
                      </span>
                    </span>
                    {filteredSectorCounts.length > 0 && (
                      <span className="hidden text-[11px] font-normal text-slate-500 sm:inline">
                        （分佈於 {filteredSectorCounts.length} 大族群：
                        {filteredSectorCounts
                          .slice(0, 4)
                          .map(([sec, cnt]) => `${sec} ${cnt}`)
                          .join('、')}
                        {filteredSectorCounts.length > 4 ? '…' : ''}）
                      </span>
                    )}
                  </>
                )}
              </div>
              <div className="flex items-center gap-2">
                {filteredStocks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => exportStocksCsv(filteredStocks, data?.tradeDate ?? '')}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                  >
                    <Download className="h-3 w-3" />
                    匯出 CSV
                  </button>
                )}
                <span className="text-[11px] text-slate-400">點擊個股看財報圖表</span>
              </div>
            </div>

            {/* Sort Chips */}
            <div className="no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 py-0.5 sm:mx-0 sm:px-0">
              {SORT_OPTIONS.map((opt) => {
                const active = sortKey === opt.key;
                const Icon = sortOrder === 'asc' ? ArrowUp : ArrowDown;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => handleSortChange(opt.key)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-medium transition-all ${
                      active
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {active && <Icon className="h-3 w-3" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* States: Loading / Error / Empty / List */}
          {loading ? (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="h-32 animate-pulse rounded-2xl border border-slate-200/70 bg-white p-4"
                />
              ))}
            </div>
          ) : error ? (
            <div className="flex flex-col items-center rounded-2xl border border-red-100 bg-white px-6 py-12 text-center">
              <CircleAlert className="h-8 w-8 text-red-500" />
              <p className="mt-3 text-sm font-semibold text-slate-900">資料載入失敗</p>
              <p className="mt-1 text-xs text-slate-500">{error}</p>
              <button
                type="button"
                onClick={refetch}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                重新載入
              </button>
            </div>
          ) : filteredStocks.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-slate-200/80 bg-white px-6 py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <SearchX className="h-6 w-6" />
              </div>
              <p className="mt-3 text-[15px] font-semibold text-slate-900">
                目前沒有符合條件的股票
              </p>
              <p className="mt-1 text-xs text-slate-400">
                試著放寬殖利率、本益比、營收門檻或清除族群篩選。
              </p>
              <button
                type="button"
                onClick={handleResetAll}
                className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                一鍵重設全部條件
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {filteredStocks.map((s) => {
                const starred = watchlist.set.has(s.code);
                return (
                  <div
                    key={s.code}
                    onClick={() => setSelectedStock(s)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedStock(s);
                      }
                    }}
                    className="cursor-pointer rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 text-left transition-all hover:border-slate-300 hover:shadow-sm active:scale-[0.99]"
                  >
                    {/* Top row */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              watchlist.toggle(s.code);
                            }}
                            aria-label={starred ? '移出自選股' : '加入自選股'}
                            className="shrink-0 text-slate-300 hover:text-amber-500"
                          >
                            <Star
                              className={`h-4 w-4 ${
                                starred ? 'fill-amber-400 text-amber-400' : ''
                              }`}
                            />
                          </button>
                          <span className="truncate text-[15px] font-bold text-slate-900">
                            {s.name}
                          </span>
                          <span className="shrink-0 text-[12px] font-medium tabular-nums text-slate-400">
                            {s.code}
                          </span>
                          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            #{s.rank}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                          <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
                            {s.sector}
                          </span>
                          <span>{s.industry}</span>
                          <span>・市值 {fmtMarketCap(s.marketCap)}</span>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-end tabular-nums">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-[16px] font-bold ${twColor(s.changePct)}`}>
                            {fmtPrice(s.close)}
                          </span>
                          <span
                            className={`min-w-[54px] rounded-md px-1.5 py-0.5 text-center text-[11px] font-semibold ${twBadge(
                              s.changePct,
                            )}`}
                          >
                            {fmtPct(s.changePct, 2, true)}
                          </span>
                        </div>
                        <span className="mt-0.5 text-[10px] text-slate-400">
                          量 {fmtLots(s.volume)}張・法人{' '}
                          <span className={`font-semibold ${twColor(s.instNet)}`}>
                            {fmtLots(s.instNet, true)}
                          </span>
                        </span>
                      </div>
                    </div>

                    {/* Metrics grid: 6 key real metrics */}
                    <div className="mt-2.5 grid grid-cols-3 gap-x-2 gap-y-2 border-t border-slate-100 pt-2.5 tabular-nums sm:grid-cols-6">
                      <div>
                        <div className="text-[10px] text-slate-400">殖利率</div>
                        <div className="text-[12px] font-semibold text-slate-900">
                          {fmtPct(s.dividendYield, 1)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400">PE / PB</div>
                        <div className="text-[12px] font-semibold text-slate-900">
                          {s.pe !== null ? fmtNum(s.pe, 1) : '--'}
                          <span className="text-slate-300"> / </span>
                          {s.pb !== null ? fmtNum(s.pb, 1) : '--'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400">營收 YoY</div>
                        <div className={`text-[12px] font-semibold ${twColor(s.revYoY)}`}>
                          {fmtPct(s.revYoY, 1, true)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400">營收 MoM</div>
                        <div className={`text-[12px] font-semibold ${twColor(s.revMoM)}`}>
                          {fmtPct(s.revMoM, 1, true)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400">EPS YoY</div>
                        <div className={`text-[12px] font-semibold ${twColor(s.epsYoY)}`}>
                          {fmtPct(s.epsYoY, 1, true)}
                        </div>
                      </div>
                      <div className="sm:text-right">
                        <div className="text-[10px] text-slate-400">毛利率 / ROE</div>
                        <div className="text-[12px] font-semibold text-slate-900">
                          {s.grossMargin !== null ? `${fmtNum(s.grossMargin, 0)}%` : '--'}
                          <span className="text-slate-300"> / </span>
                          {s.roe !== null ? `${fmtNum(s.roe, 0)}%` : '--'}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Bottom Floating Filter Bar */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-safe">
        <div className="pointer-events-auto flex w-full max-w-5xl items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white/95 px-4 py-2.5 shadow-[0_8px_28px_rgba(15,23,42,0.12)] backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-2 text-[12px] text-slate-500 tabular-nums">
            {activeFilterCount > 0 ? (
              <>
                <span>
                  已啟用 <strong className="text-slate-900">{activeFilterCount}</strong> 項篩選條件
                </span>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-200"
                >
                  <RotateCcw className="h-3 w-3" />
                  清除
                </button>
              </>
            ) : (
              <span>目前未套用進階條件（顯示完整 200 大）</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-[13px] font-semibold text-white shadow-sm hover:bg-slate-800 active:scale-[0.98]"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>微調條件</span>
            {activeFilterCount > 0 && (
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white/20 px-1.5 text-[11px] font-bold">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>
      </div>

      <FilterDrawer
        open={drawerOpen}
        criteria={criteria}
        stocks={allStocks}
        sectorStats={sectorStats}
        watchlist={watchlist.set}
        onClose={() => setDrawerOpen(false)}
        onApply={(next) => setCriteria(next)}
        onReset={handleResetAll}
      />

      <StockDetailModal
        stock={selectedStock}
        starred={selectedStock ? watchlist.set.has(selectedStock.code) : false}
        onToggleStar={watchlist.toggle}
        onClose={() => setSelectedStock(null)}
      />
    </div>
  );
}
