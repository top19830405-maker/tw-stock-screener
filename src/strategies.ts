import type { FilterCriteria, SortKey, SortOrder, StockSummary, StrategyId } from './types';

export interface StrategyConfig {
  id: StrategyId;
  title: string;
  subtitle: string;
  badgeColor: string;
  activeBg: string;
  idleBg: string;
  idleText: string;
  defaultSortKey: SortKey;
  defaultSortOrder: SortOrder;
  defaults: Partial<FilterCriteria>;
}

export const STRATEGIES: StrategyConfig[] = [
  {
    id: 'high_yield',
    title: '高殖利率存股',
    subtitle: '殖利率 ≥ 4.5%・PE ≤ 18・獲利為正・量 ≥ 300 張',
    badgeColor: 'amber',
    activeBg: 'bg-amber-500 text-white',
    idleBg: 'bg-amber-50',
    idleText: 'text-amber-600',
    defaultSortKey: 'dividendYield',
    defaultSortOrder: 'desc',
    defaults: {
      minDividendYield: 4.5,
      maxPe: 18,
      positiveEpsOnly: true,
      minVolume: 300,
    },
  },
  {
    id: 'rev_growth',
    title: '營收爆發成長',
    subtitle: '月營收 YoY ≥ 20%・MoM > 0%',
    badgeColor: 'red',
    activeBg: 'bg-red-600 text-white',
    idleBg: 'bg-red-50',
    idleText: 'text-red-600',
    defaultSortKey: 'revYoY',
    defaultSortOrder: 'desc',
    defaults: {
      minRevYoY: 20,
      minRevMoM: 0.01,
    },
  },
  {
    id: 'value',
    title: '低估價值股',
    subtitle: 'PE ≤ 12・PB ≤ 1.5・殖利率 ≥ 3%・獲利為正',
    badgeColor: 'indigo',
    activeBg: 'bg-indigo-600 text-white',
    idleBg: 'bg-indigo-50',
    idleText: 'text-indigo-600',
    defaultSortKey: 'pe',
    defaultSortOrder: 'asc',
    defaults: {
      minDividendYield: 3,
      maxPe: 12,
      maxPb: 1.5,
      positiveEpsOnly: true,
    },
  },
  {
    id: 'quality',
    title: '穩健績優成長',
    subtitle: '營收 YoY > 0%・EPS YoY > 0%・殖利率 ≥ 2%',
    badgeColor: 'emerald',
    activeBg: 'bg-emerald-600 text-white',
    idleBg: 'bg-emerald-50',
    idleText: 'text-emerald-600',
    defaultSortKey: 'roe',
    defaultSortOrder: 'desc',
    defaults: {
      minDividendYield: 2,
      minRevYoY: 0.01,
      minEpsYoY: 0.01,
      positiveEpsOnly: true,
    },
  },
  {
    id: 'inst_buy',
    title: '法人買超動能',
    subtitle: '三大法人買超・營收 YoY > 0%・量 ≥ 500 張',
    badgeColor: 'sky',
    activeBg: 'bg-sky-600 text-white',
    idleBg: 'bg-sky-50',
    idleText: 'text-sky-600',
    defaultSortKey: 'instNet',
    defaultSortOrder: 'desc',
    defaults: {
      instBuyOnly: true,
      minRevYoY: 0.01,
      minVolume: 500,
    },
  },
  {
    id: 'high_margin',
    title: '高毛利護城河',
    subtitle: '毛利率 ≥ 30%・營益率 ≥ 15%・獲利為正',
    badgeColor: 'violet',
    activeBg: 'bg-violet-600 text-white',
    idleBg: 'bg-violet-50',
    idleText: 'text-violet-600',
    defaultSortKey: 'grossMargin',
    defaultSortOrder: 'desc',
    defaults: {
      minGrossMargin: 30,
      minOpMargin: 15,
      positiveEpsOnly: true,
    },
  },
];

const ALL_STRATEGY: StrategyConfig = {
  id: 'all',
  title: '全部 200 大',
  subtitle: '台灣前 200 大市值上市公司完整名單',
  badgeColor: 'slate',
  activeBg: 'bg-slate-900 text-white',
  idleBg: 'bg-slate-100',
  idleText: 'text-slate-600',
  defaultSortKey: 'rank',
  defaultSortOrder: 'asc',
  defaults: {},
};

export const STRATEGY_MAP: Record<StrategyId, StrategyConfig> = Object.fromEntries([
  ['all', ALL_STRATEGY],
  ...STRATEGIES.map((item) => [item.id, item] as const),
]) as Record<StrategyId, StrategyConfig>;

export function createCriteria(strategy: StrategyId = 'all'): FilterCriteria {
  const cfg = STRATEGY_MAP[strategy];
  return {
    strategy,
    tier: 'ALL',
    search: '',
    sectors: [],
    excludedSectors: [],
    minDividendYield: null,
    maxPe: null,
    maxPb: null,
    minRevYoY: null,
    minRevMoM: null,
    minEpsYoY: null,
    minGrossMargin: null,
    minOpMargin: null,
    minRoe: null,
    minVolume: null,
    positiveEpsOnly: false,
    instBuyOnly: false,
    ...cfg.defaults,
  };
}

export function applyStrategyPreset(
  prev: FilterCriteria,
  strategy: StrategyId,
): { criteria: FilterCriteria; sortKey: SortKey; sortOrder: SortOrder } {
  const cfg = STRATEGY_MAP[strategy];
  const fresh = createCriteria(strategy);
  return {
    criteria: {
      ...fresh,
      tier: prev.tier,
      search: prev.search,
      sectors: prev.sectors,
      excludedSectors: prev.excludedSectors,
    },
    sortKey: cfg.defaultSortKey,
    sortOrder: cfg.defaultSortOrder,
  };
}

function gte(val: number | null, min: number | null): boolean {
  if (min === null) return true;
  if (val === null || !Number.isFinite(val)) return false;
  return val >= min;
}

function ltePos(val: number | null, max: number | null): boolean {
  if (max === null) return true;
  if (val === null || !Number.isFinite(val) || val <= 0) return false;
  return val <= max;
}

export function matchesCriteria(
  stock: StockSummary,
  criteria: FilterCriteria,
  watchlist: Set<string>,
): boolean {
  if (criteria.tier === 'WATCHLIST') {
    if (!watchlist.has(stock.code)) return false;
  } else if (criteria.tier !== 'ALL' && stock.tier !== criteria.tier) {
    return false;
  }

  if (criteria.sectors.length > 0 && !criteria.sectors.includes(stock.sector)) {
    return false;
  }
  if (criteria.excludedSectors.length > 0 && criteria.excludedSectors.includes(stock.sector)) {
    return false;
  }

  const q = criteria.search.trim().toLowerCase();
  if (q.length > 0) {
    const hit =
      stock.code.toLowerCase().includes(q) ||
      stock.name.toLowerCase().includes(q) ||
      stock.industry.toLowerCase().includes(q) ||
      stock.sector.toLowerCase().includes(q);
    if (!hit) return false;
  }

  if (!gte(stock.dividendYield, criteria.minDividendYield)) return false;
  if (!ltePos(stock.pe, criteria.maxPe)) return false;
  if (!ltePos(stock.pb, criteria.maxPb)) return false;
  if (!gte(stock.revYoY, criteria.minRevYoY)) return false;
  if (!gte(stock.revMoM, criteria.minRevMoM)) return false;
  if (!gte(stock.epsYoY, criteria.minEpsYoY)) return false;
  if (!gte(stock.grossMargin, criteria.minGrossMargin)) return false;
  if (!gte(stock.opMargin, criteria.minOpMargin)) return false;
  if (!gte(stock.roe, criteria.minRoe)) return false;
  if (!gte(stock.volume, criteria.minVolume)) return false;

  if (criteria.positiveEpsOnly) {
    const epsCheck = stock.ttmEps ?? stock.cumEps;
    if (epsCheck === null || epsCheck <= 0) return false;
  }

  if (criteria.instBuyOnly) {
    if (stock.instNet === null || stock.instNet <= 0) return false;
  }

  return true;
}

export function countActiveFilters(c: FilterCriteria): number {
  let n = 0;
  if (c.minDividendYield !== null) n++;
  if (c.maxPe !== null) n++;
  if (c.maxPb !== null) n++;
  if (c.minRevYoY !== null) n++;
  if (c.minRevMoM !== null) n++;
  if (c.minEpsYoY !== null) n++;
  if (c.minGrossMargin !== null) n++;
  if (c.minOpMargin !== null) n++;
  if (c.minRoe !== null) n++;
  if (c.minVolume !== null) n++;
  if (c.positiveEpsOnly) n++;
  if (c.instBuyOnly) n++;
  if (c.excludedSectors.length > 0) n++;
  return n;
}

function sortValue(s: StockSummary, key: SortKey): number | null {
  switch (key) {
    case 'rank':
      return s.rank;
    case 'dividendYield':
      return s.dividendYield;
    case 'pe':
      return s.pe !== null && s.pe > 0 ? s.pe : null;
    case 'pb':
      return s.pb !== null && s.pb > 0 ? s.pb : null;
    case 'revYoY':
      return s.revYoY;
    case 'revMoM':
      return s.revMoM;
    case 'epsYoY':
      return s.epsYoY;
    case 'grossMargin':
      return s.grossMargin;
    case 'roe':
      return s.roe;
    case 'instNet':
      return s.instNet;
    case 'volume':
      return s.volume;
    case 'changePct':
      return s.changePct;
  }
}

export function filterAndSortStocks(
  stocks: StockSummary[],
  criteria: FilterCriteria,
  sortKey: SortKey,
  sortOrder: SortOrder,
  watchlist: Set<string>,
): StockSummary[] {
  return stocks
    .filter((s) => matchesCriteria(s, criteria, watchlist))
    .sort((a, b) => {
      const av = sortValue(a, sortKey);
      const bv = sortValue(b, sortKey);
      if (av === null && bv === null) return a.rank - b.rank;
      if (av === null) return 1;
      if (bv === null) return -1;
      const diff = av - bv;
      if (diff === 0) return a.rank - b.rank;
      return sortOrder === 'asc' ? diff : -diff;
    });
}
