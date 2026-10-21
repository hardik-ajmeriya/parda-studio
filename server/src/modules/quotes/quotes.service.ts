import { Types } from 'mongoose';
import { Fabric } from '../../models/Fabric.js';
import { getPricing } from '../../models/Setting.js';
import { AppError } from '../../lib/http.js';
import { priceWindow, quoteTotals } from '../../lib/pricing.js';
import type { WindowIn } from './quotes.schemas.js';

export type PriceableWindow = WindowIn & { measured?: { widthCm?: number | null; heightCm?: number | null } | null };

/** Looks up the fabrics and prices every window. Throws 400 with a field path when a fabric is wrong. */
export async function priceWindows<T extends PriceableWindow>(windows: T[], discount: { type: 'flat' | 'percent'; value: number } | null = null, opts: { activeOnly?: boolean; needStock?: boolean } = { activeOnly: true }) {
  const ids = [...new Set(windows.flatMap((w) => [w.fabricId, w.sheerFabricId].filter(Boolean).map(String)))];
  const fabrics = await Fabric.find({ _id: { $in: ids.map((i) => new Types.ObjectId(i)) }, ...(opts.activeOnly !== false ? { isActive: true } : {}) }).lean();
  const byId = new Map(fabrics.map((f) => [String(f._id), f]));
  const rules = await getPricing();

  const priced = windows.map((w, i) => {
    const fabric = byId.get(String(w.fabricId));
    if (!fabric) throw new AppError(400, 'VALIDATION_ERROR', 'Fabric not found', { [`windows.${i}.fabricId`]: 'This fabric is not available' });
    const wantBlind = w.product === 'blinds';
    if (wantBlind !== (fabric.category === 'blind')) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Wrong fabric type', { [`windows.${i}.fabricId`]: wantBlind ? 'Pick a blind fabric' : 'Pick a curtain or sheer fabric' });
    }
    const sheer = w.sheerFabricId ? byId.get(String(w.sheerFabricId)) ?? null : null;
    if (w.sheerFabricId && (!sheer || sheer.category !== 'sheer')) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Sheer not found', { [`windows.${i}.sheerFabricId`]: 'Pick a sheer fabric' });
    }
    if (opts.needStock) {
      for (const [f, key] of [[fabric, 'fabricId'], [sheer, 'sheerFabricId']] as const) {
        if (f && f.category !== 'blind' && (f.stockMetres ?? 0) <= 0) throw new AppError(400, 'VALIDATION_ERROR', `${f.name} is out of stock`, { [`windows.${i}.${key}`]: `${f.name} is out of stock. Pick another or ask us.` });
      }
    }
    const p = priceWindow(w, fabric, sheer, rules);
    return { ...w, lines: p.lines, total: p.total };
  });
  const totals = quoteTotals(priced.map((p) => p.total), discount, rules.gstPercent);
  return { windows: priced, ...totals, gstPercent: rules.gstPercent };
}
