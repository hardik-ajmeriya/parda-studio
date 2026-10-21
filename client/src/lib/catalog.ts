import { useEffect, useState } from 'react';
import { api } from './api';

export interface Fabric {
  _id: string; slug: string; name: string; category: 'curtain' | 'sheer' | 'lining' | 'blind';
  quality: 'economy' | 'standard' | 'premium'; type: string; lightControl: string;
  pricePerMetre?: number; pricePerSqFt?: number; colours: { name: string; hex?: string }[]; images?: { url: string; kind?: string }[];
  inStock?: boolean; widthCm?: number; composition?: string; care?: string; bestFor?: string[]; description?: { en?: string; gu?: string; hi?: string };
}

export const LIGHT_LABEL: Record<string, string> = { sheer: 'Lets light in', filtering: 'Light filtering', dimout: 'Dim-out', blackout: 'Blackout' };
export const LIGHT_BAR: Record<string, number> = { sheer: 18, filtering: 45, dimout: 75, blackout: 96 };
export const TYPE_LABEL: Record<string, string> = { plain: 'Plain', linen_look: 'Linen look', pattern: 'Pattern', blackout: 'Blackout', dimout: 'Dim-out', sheer: 'Sheer' };
export const fabricPrice = (f: Fabric) => (f.pricePerSqFt ? `₹${f.pricePerSqFt.toLocaleString('en-IN')}/sq ft` : `₹${(f.pricePerMetre ?? 0).toLocaleString('en-IN')}/m`);

const cache = new Map<string, Promise<Fabric[]>>();
export function loadFabrics(category: Fabric['category']): Promise<Fabric[]> {
  if (!cache.has(category)) {
    const p = api<{ items: Fabric[] }>(`/fabrics?category=${category}&limit=50`).then((r) => r.items);
    p.catch(() => cache.delete(category));
    cache.set(category, p);
  }
  return cache.get(category)!;
}

/** All public fabrics by category. Empty arrays while loading or if the API is down. */
export function useCatalog() {
  const [state, set] = useState<{ curtain: Fabric[]; sheer: Fabric[]; blind: Fabric[]; ready: boolean; error: boolean }>(
    { curtain: [], sheer: [], blind: [], ready: false, error: false });
  useEffect(() => {
    let live = true;
    Promise.all([loadFabrics('curtain'), loadFabrics('sheer'), loadFabrics('blind')])
      .then(([curtain, sheer, blind]) => live && set({ curtain, sheer, blind, ready: true, error: false }))
      .catch(() => live && set((s) => ({ ...s, ready: true, error: true })));
    return () => { live = false; };
  }, []);
  return state;
}

export const minPrice = (list: Fabric[], pick: (f: Fabric) => boolean = () => true) => {
  const prices = list.filter(pick).map((f) => f.pricePerMetre ?? f.pricePerSqFt ?? Infinity).filter(Number.isFinite);
  return prices.length ? Math.min(...prices) : null;
};
