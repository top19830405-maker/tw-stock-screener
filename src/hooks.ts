import { useCallback, useEffect, useState } from 'react';
import type { StockDetail, SummaryPayload } from './types';

const detailCache = new Map<string, StockDetail>();

export function useStockSummary() {
  const [data, setData] = useState<SummaryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const refetch = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`./data/stocks_summary.json?t=${Date.now()}`, {
          signal: controller.signal,
          cache: 'no-cache',
        });
        if (!res.ok) {
          throw new Error(`無法載入台股 200 大資料（HTTP ${res.status}）`);
        }
        const json = (await res.json()) as SummaryPayload;
        if (!cancelled) setData(json);
      } catch (err) {
        if (cancelled || (err instanceof DOMException && err.name === 'AbortError')) return;
        setError(err instanceof Error ? err.message : '載入資料時發生未知錯誤');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [tick]);

  return { data, loading, error, refetch };
}

export function useStockDetail(code: string | null) {
  const [detail, setDetail] = useState<StockDetail | null>(() =>
    code ? detailCache.get(code) ?? null : null,
  );
  const [loading, setLoading] = useState(Boolean(code && !detailCache.has(code)));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!code) {
      setDetail(null);
      setLoading(false);
      setError(null);
      return;
    }

    const hit = detailCache.get(code);
    if (hit) {
      setDetail(hit);
      setLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    async function load(target: string) {
      setLoading(true);
      setError(null);
      setDetail(null);
      try {
        const res = await fetch(`./data/details/${target}.json`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`無法載入個股 ${target} 詳細財報（HTTP ${res.status}）`);
        }
        const json = (await res.json()) as StockDetail;
        detailCache.set(target, json);
        if (!cancelled) setDetail(json);
      } catch (err) {
        if (cancelled || (err instanceof DOMException && err.name === 'AbortError')) return;
        setError(err instanceof Error ? err.message : '載入個股詳情失敗');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load(code);
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [code]);

  return { detail, loading, error };
}

const WATCHLIST_KEY = 'tw_top200_watchlist_v1';

export function useWatchlist() {
  const [codes, setCodes] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(WATCHLIST_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });

  const toggle = useCallback((code: string) => {
    setCodes((prev) => {
      const next = prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code];
      try {
        localStorage.setItem(WATCHLIST_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);

  return { codes, set: new Set(codes), toggle };
}
