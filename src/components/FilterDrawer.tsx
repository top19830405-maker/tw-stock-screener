import { useEffect, useMemo, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { matchesCriteria } from '../strategies';
import type { FilterCriteria, SectorStat, StockSummary } from '../types';

interface Props {
  open: boolean;
  criteria: FilterCriteria;
  stocks: StockSummary[];
  sectorStats: SectorStat[];
  watchlist: Set<string>;
  onClose: () => void;
  onApply: (next: FilterCriteria) => void;
  onReset: () => void;
}

interface ChipOption {
  label: string;
  value: number | null;
}

const YIELD_CHIPS: ChipOption[] = [
  { label: '不限', value: null },
  { label: '3%', value: 3 },
  { label: '4.5%', value: 4.5 },
  { label: '5%', value: 5 },
  { label: '7%', value: 7 },
];

const PE_CHIPS: ChipOption[] = [
  { label: '不限', value: null },
  { label: '12', value: 12 },
  { label: '15', value: 15 },
  { label: '18', value: 18 },
  { label: '25', value: 25 },
  { label: '35', value: 35 },
];

const PB_CHIPS: ChipOption[] = [
  { label: '不限', value: null },
  { label: '1.2', value: 1.2 },
  { label: '1.5', value: 1.5 },
  { label: '2.0', value: 2 },
  { label: '3.0', value: 3 },
];

const REV_YOY_CHIPS: ChipOption[] = [
  { label: '不限', value: null },
  { label: '> 0%', value: 0.01 },
  { label: '10%', value: 10 },
  { label: '20%', value: 20 },
  { label: '50%', value: 50 },
];

const REV_MOM_CHIPS: ChipOption[] = [
  { label: '不限', value: null },
  { label: '> 0%', value: 0.01 },
  { label: '5%', value: 5 },
  { label: '10%', value: 10 },
  { label: '20%', value: 20 },
];

const EPS_YOY_CHIPS: ChipOption[] = [
  { label: '不限', value: null },
  { label: '> 0%', value: 0.01 },
  { label: '10%', value: 10 },
  { label: '25%', value: 25 },
  { label: '50%', value: 50 },
];

const MARGIN_CHIPS: ChipOption[] = [
  { label: '不限', value: null },
  { label: '15%', value: 15 },
  { label: '25%', value: 25 },
  { label: '30%', value: 30 },
  { label: '40%', value: 40 },
];

const OP_MARGIN_CHIPS: ChipOption[] = [
  { label: '不限', value: null },
  { label: '5%', value: 5 },
  { label: '10%', value: 10 },
  { label: '15%', value: 15 },
  { label: '25%', value: 25 },
];

const ROE_CHIPS: ChipOption[] = [
  { label: '不限', value: null },
  { label: '8%', value: 8 },
  { label: '12%', value: 12 },
  { label: '15%', value: 15 },
  { label: '20%', value: 20 },
];

const VOL_CHIPS: ChipOption[] = [
  { label: '不限', value: null },
  { label: '300張', value: 300 },
  { label: '500張', value: 500 },
  { label: '1,000張', value: 1000 },
  { label: '5,000張', value: 5000 },
];

function ChipRow({
  label,
  valueText,
  options,
  current,
  onChange,
}: {
  label: string;
  valueText: string;
  options: ChipOption[];
  current: number | null;
  onChange: (val: number | null) => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-semibold text-slate-900">{label}</span>
        <span className="text-[12px] font-bold tabular-nums text-slate-800">{valueText}</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {options.map((opt) => {
          const active = current === opt.value;
          return (
            <button
              key={opt.label}
              type="button"
              onClick={() => onChange(opt.value)}
              className={`rounded-lg px-2.5 py-1.5 text-[12px] font-medium tabular-nums transition-colors ${
                active
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function FilterDrawer({
  open,
  criteria,
  stocks,
  sectorStats,
  watchlist,
  onClose,
  onApply,
  onReset,
}: Props) {
  const [draft, setDraft] = useState<FilterCriteria>(criteria);

  useEffect(() => {
    if (open) setDraft(criteria);
  }, [open, criteria]);

  useEffect(() => {
    if (!open) return;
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
  }, [open, onClose]);

  const previewCount = useMemo(
    () => (open ? stocks.filter((s) => matchesCriteria(s, draft, watchlist)).length : 0),
    [open, stocks, draft, watchlist],
  );

  if (!open) return null;

  const toggleExcludedSector = (sector: string) => {
    setDraft((prev) => {
      const exists = prev.excludedSectors.includes(sector);
      const excludedSectors = exists
        ? prev.excludedSectors.filter((s) => s !== sector)
        : [...prev.excludedSectors, sector];
      return {
        ...prev,
        excludedSectors,
        sectors: prev.sectors.filter((s) => s !== sector),
      };
    });
  };

  const handleReset = () => {
    onReset();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="進階條件微調"
    >
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div className="relative z-10 flex max-h-[88dvh] w-full max-w-2xl flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="flex justify-center pt-2.5 sm:hidden">
          <div className="h-1 w-10 rounded-full bg-slate-300" />
        </div>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div>
            <h2 className="text-[16px] font-bold text-slate-900">進階條件微調</h2>
            <p className="text-[11px] text-slate-400">
              所有已套用條件皆完整顯示，即時試算符合檔數
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉條件抽屜"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <ChipRow
              label="最低現金殖利率"
              valueText={draft.minDividendYield === null ? '不限' : `≥ ${draft.minDividendYield}%`}
              options={YIELD_CHIPS}
              current={draft.minDividendYield}
              onChange={(v) => setDraft((p) => ({ ...p, minDividendYield: v }))}
            />
            <ChipRow
              label="最高本益比 (PE)"
              valueText={draft.maxPe === null ? '不限' : `≤ ${draft.maxPe} 倍`}
              options={PE_CHIPS}
              current={draft.maxPe}
              onChange={(v) => setDraft((p) => ({ ...p, maxPe: v }))}
            />
            <ChipRow
              label="最高股價淨值比 (PB)"
              valueText={draft.maxPb === null ? '不限' : `≤ ${draft.maxPb} 倍`}
              options={PB_CHIPS}
              current={draft.maxPb}
              onChange={(v) => setDraft((p) => ({ ...p, maxPb: v }))}
            />
            <ChipRow
              label="最低月營收 YoY"
              valueText={
                draft.minRevYoY === null
                  ? '不限'
                  : draft.minRevYoY === 0.01
                    ? '> 0%'
                    : `≥ +${draft.minRevYoY}%`
              }
              options={REV_YOY_CHIPS}
              current={draft.minRevYoY}
              onChange={(v) => setDraft((p) => ({ ...p, minRevYoY: v }))}
            />
            <ChipRow
              label="最低月營收 MoM"
              valueText={
                draft.minRevMoM === null
                  ? '不限'
                  : draft.minRevMoM === 0.01
                    ? '> 0%'
                    : `≥ +${draft.minRevMoM}%`
              }
              options={REV_MOM_CHIPS}
              current={draft.minRevMoM}
              onChange={(v) => setDraft((p) => ({ ...p, minRevMoM: v }))}
            />
            <ChipRow
              label="最低單季 EPS YoY"
              valueText={
                draft.minEpsYoY === null
                  ? '不限'
                  : draft.minEpsYoY === 0.01
                    ? '> 0%'
                    : `≥ +${draft.minEpsYoY}%`
              }
              options={EPS_YOY_CHIPS}
              current={draft.minEpsYoY}
              onChange={(v) => setDraft((p) => ({ ...p, minEpsYoY: v }))}
            />
            <ChipRow
              label="最低毛利率"
              valueText={draft.minGrossMargin === null ? '不限' : `≥ ${draft.minGrossMargin}%`}
              options={MARGIN_CHIPS}
              current={draft.minGrossMargin}
              onChange={(v) => setDraft((p) => ({ ...p, minGrossMargin: v }))}
            />
            <ChipRow
              label="最低營業利益率"
              valueText={draft.minOpMargin === null ? '不限' : `≥ ${draft.minOpMargin}%`}
              options={OP_MARGIN_CHIPS}
              current={draft.minOpMargin}
              onChange={(v) => setDraft((p) => ({ ...p, minOpMargin: v }))}
            />
            <ChipRow
              label="最低年化 ROE"
              valueText={draft.minRoe === null ? '不限' : `≥ ${draft.minRoe}%`}
              options={ROE_CHIPS}
              current={draft.minRoe}
              onChange={(v) => setDraft((p) => ({ ...p, minRoe: v }))}
            />
            <ChipRow
              label="最低日成交量（防冷門）"
              valueText={
                draft.minVolume === null ? '不限' : `≥ ${draft.minVolume.toLocaleString()} 張`
              }
              options={VOL_CHIPS}
              current={draft.minVolume}
              onChange={(v) => setDraft((p) => ({ ...p, minVolume: v }))}
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3">
              <div>
                <div className="text-[13px] font-semibold text-slate-900">僅顯示獲利為正</div>
                <div className="text-[11px] text-slate-400">排除近 4 季或累計虧損標的</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={draft.positiveEpsOnly}
                onClick={() => setDraft((p) => ({ ...p, positiveEpsOnly: !p.positiveEpsOnly }))}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  draft.positiveEpsOnly ? 'bg-slate-900' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    draft.positiveEpsOnly ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3">
              <div>
                <div className="text-[13px] font-semibold text-slate-900">僅顯示三大法人買超</div>
                <div className="text-[11px] text-slate-400">最新交易日法人合計淨買超 &gt; 0</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={draft.instBuyOnly}
                onClick={() => setDraft((p) => ({ ...p, instBuyOnly: !p.instBuyOnly }))}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  draft.instBuyOnly ? 'bg-slate-900' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    draft.instBuyOnly ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-slate-900">排除特定族群</span>
              <span className="text-[11px] text-slate-400">
                {draft.excludedSectors.length > 0
                  ? `已排除 ${draft.excludedSectors.length} 個族群`
                  : '點選想避開的族群（如金融、航運）'}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {sectorStats.map(({ sector, count }) => {
                const excluded = draft.excludedSectors.includes(sector);
                return (
                  <button
                    key={sector}
                    type="button"
                    onClick={() => toggleExcludedSector(sector)}
                    className={`rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition-colors ${
                      excluded
                        ? 'bg-red-100 text-red-700 line-through ring-1 ring-red-200'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {sector} ({count})
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="pb-safe flex items-center gap-2.5 border-t border-slate-100 bg-white px-5 pt-3">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex w-1/3 items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white py-3 text-[14px] font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-4 w-4" />
            重設全部
          </button>
          <button
            type="button"
            onClick={() => {
              onApply(draft);
              onClose();
            }}
            className="w-2/3 rounded-2xl bg-slate-900 py-3 text-[14px] font-semibold text-white shadow-sm hover:bg-slate-800 tabular-nums"
          >
            套用條件（符合 {previewCount} 檔）
          </button>
        </div>
      </div>
    </div>
  );
}
