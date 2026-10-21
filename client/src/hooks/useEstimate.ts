import { useEffect, useState } from 'react';
import { post } from '../lib/api';

export interface EstimateWindow {
  room: string; product: 'curtain' | 'curtain_sheer' | 'sheer' | 'blinds'; fabricId: string; sheerFabricId?: string;
  style: 'eyelet' | 'pinch_pleat' | 'ripple_fold'; lining: 'none' | 'standard' | 'dimout' | 'blackout';
  hardware: 'rod' | 'track' | 'own'; widthCm: number; heightCm: number;
}
export interface EstimateResult { total: number; windows: { total: number; lines: { item: string; qty: number; unit: string; rate: number; amount: number }[] }[] }

/** Asks the server for a price whenever the windows change (debounced). null input = nothing to price. */
export function useEstimate(windows: EstimateWindow[] | null, delay = 350) {
  const [result, setResult] = useState<EstimateResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = windows ? JSON.stringify(windows) : '';

  useEffect(() => {
    if (!key) { setResult(null); return; }
    let live = true;
    setLoading(true);
    const t = setTimeout(() => {
      post<EstimateResult>('/quotes/estimate', { windows: JSON.parse(key) })
        .then((r) => { if (live) { setResult(r); setError(null); } })
        .catch((e) => { if (live) setError(e.message ?? 'Could not get a price'); })
        .finally(() => live && setLoading(false));
    }, delay);
    return () => { live = false; clearTimeout(t); };
  }, [key, delay]);

  return { result, loading, error };
}
