export type MarketTier = 'ALL' | 'TOP50' | 'TOP100' | 'TOP200' | 'WATCHLIST';

export type StrategyId =
  | 'all'
  | 'high_yield'
  | 'rev_growth'
  | 'value'
  | 'quality'
  | 'inst_buy'
  | 'high_margin';

export type SortKey =
  | 'rank'
  | 'dividendYield'
  | 'pe'
  | 'pb'
  | 'revYoY'
  | 'revMoM'
  | 'epsYoY'
  | 'grossMargin'
  | 'roe'
  | 'instNet'
  | 'volume'
  | 'changePct';

export type SortOrder = 'asc' | 'desc';

export interface StockSummary {
  rank: number;
  code: string;
  name: string;
  industry: string;
  sector: string;
  tier: 'TOP50' | 'TOP100' | 'TOP200';
  marketCap: number;
  close: number;
  change: number;
  changePct: number;
  volume: number;
  tradeValue: number;
  pe: number | null;
  pb: number | null;
  dividendYield: number | null;
  latestRevMonth: string;
  latestRev: number | null;
  revYoY: number | null;
  revMoM: number | null;
  cumRevYoY: number | null;
  latestEpsQuarter: string | null;
  latestEps: number | null;
  cumEps: number | null;
  ttmEps: number | null;
  epsYoY: number | null;
  grossMargin: number | null;
  opMargin: number | null;
  netMargin: number | null;
  roe: number | null;
  debtRatio: number | null;
  foreignNet: number | null;
  trustNet: number | null;
  dealerNet: number | null;
  instNet: number | null;
}

export interface SectorStat {
  sector: string;
  count: number;
}

export interface SummaryPayload {
  updatedAt: string;
  tradeDate: string;
  t86Date: string | null;
  latestRevMonth: string;
  dataSource: string;
  totalCount: number;
  sectorStats: SectorStat[];
  stocks: StockSummary[];
}

export interface MonthlyRevenuePoint {
  month: string;
  revenue: number;
  yoy: number | null;
  mom: number | null;
}

export interface QuarterlyEpsPoint {
  quarter: string;
  eps: number;
  yoy: number | null;
}

export interface StockDetail {
  code: string;
  name: string;
  industry: string;
  sector: string;
  revNote: string;
  nav: number | null;
  monthlyRevenue: MonthlyRevenuePoint[];
  quarterlyEps: QuarterlyEpsPoint[];
}

export interface FilterCriteria {
  strategy: StrategyId;
  tier: MarketTier;
  search: string;
  sectors: string[];
  excludedSectors: string[];
  minDividendYield: number | null;
  maxPe: number | null;
  maxPb: number | null;
  minRevYoY: number | null;
  minRevMoM: number | null;
  minEpsYoY: number | null;
  minGrossMargin: number | null;
  minOpMargin: number | null;
  minRoe: number | null;
  minVolume: number | null;
  positiveEpsOnly: boolean;
  instBuyOnly: boolean;
}
