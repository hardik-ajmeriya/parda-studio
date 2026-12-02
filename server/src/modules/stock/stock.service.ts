import { Types } from 'mongoose';
import { Fabric } from '../../models/Fabric.js';
import { StockMove } from '../../models/StockMove.js';

type Reason = 'order' | 'order_cancelled' | 'restock' | 'adjust' | 'import' | 'opening';

/** Changes a fabric's stock by `change` metres and records why. Atomic per fabric. */
export interface Move { change: number; balanceAfter: number }
export async function moveStock(fabricId: unknown, change: number, reason: Reason, opts: { note?: string; orderId?: unknown; by?: string } = {}): Promise<Move | null> {
  const rounded = Math.round(change * 10) / 10;
  if (!rounded) return null;
  const f = await Fabric.findByIdAndUpdate(fabricId as never, { $inc: { stockMetres: rounded } }, { returnDocument: 'after' }).select('stockMetres name').lean();
  if (!f) return null;
  const balanceAfter = Math.round((f.stockMetres ?? 0) * 10) / 10;
  if (balanceAfter !== f.stockMetres) await Fabric.updateOne({ _id: f._id }, { stockMetres: balanceAfter });
  await StockMove.create({ fabricId: f._id, change: rounded, balanceAfter, reason, note: opts.note, orderId: opts.orderId as never, by: opts.by });
  return { change: rounded, balanceAfter };
}

/** Sets stock to an exact count (a stock-take) and records the difference. */
export async function setStock(fabricId: unknown, metres: number, reason: 'adjust' | 'import', opts: { note?: string; by?: string } = {}): Promise<Move | null> {
  const f = await Fabric.findById(fabricId as never).select('stockMetres').lean();
  if (!f) return null;
  return moveStock(fabricId, metres - (f.stockMetres ?? 0), reason, opts);
}

interface QuoteLike { windows: { fabricId?: unknown; sheerFabricId?: unknown; lines?: { item?: string | null; unit?: string | null; qty?: number | null }[] }[] }

/**
 * Metres of each fabric a quote uses, read from its price lines:
 * the line named after the fabric with unit "m" (lining lines are not fabric stock).
 */
export async function metresPerFabric(quote: QuoteLike): Promise<Map<string, number>> {
  const ids = [...new Set(quote.windows.flatMap((w) => [w.fabricId, w.sheerFabricId]).filter(Boolean).map(String))];
  const fabrics = await Fabric.find({ _id: { $in: ids.map((i) => new Types.ObjectId(i)) } }).select('name category').lean();
  const name = new Map(fabrics.map((f) => [String(f._id), f]));
  const need = new Map<string, number>();
  for (const w of quote.windows) {
    for (const id of [w.fabricId, w.sheerFabricId].filter(Boolean).map(String)) {
      const f = name.get(id);
      if (!f || f.category === 'blind') continue;
      const line = w.lines?.find((l) => l.unit === 'm' && l.item === f.name);
      if (line?.qty) need.set(id, Math.round(((need.get(id) ?? 0) + line.qty) * 10) / 10);
    }
  }
  return need;
}
