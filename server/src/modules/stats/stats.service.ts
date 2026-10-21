import { Order } from '../../models/Order.js';
import { Quote } from '../../models/Quote.js';
import { Fabric } from '../../models/Fabric.js';
import { todayIST } from '../../lib/time.js';

const IST = 5.5 * 3600e3;
export const monthRange = (m: string) => {
  const [y, mo] = m.split('-').map(Number);
  return { from: new Date(Date.UTC(y, mo - 1, 1) - IST), to: new Date(Date.UTC(y, mo, 1) - IST) };
};
export const prevMonth = (m: string) => { const [y, mo] = m.split('-').map(Number); return mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, '0')}`; };
export const currentMonth = () => todayIST().slice(0, 7);

async function monthNumbers(m: string) {
  const { from, to } = monthRange(m);
  const range = { $gte: from, $lt: to };
  const [orders, quotes, fitted] = await Promise.all([
    Order.find({ createdAt: range, stage: { $ne: 'cancelled' } }).select('total').lean(),
    Quote.countDocuments({ createdAt: range }),
    Order.find({ fittedAt: range }).select('createdAt fittedAt').lean(),
  ]);
  const days = fitted.map((o) => (o.fittedAt!.getTime() - o.createdAt.getTime()) / 864e5);
  return {
    orders: orders.length,
    sales: orders.reduce((s, o) => s + o.total, 0),
    quotes,
    quoteToOrder: quotes ? Math.round((orders.length / quotes) * 100) : 0,
    avgDaysToFit: days.length ? Math.round((days.reduce((a, b) => a + b, 0) / days.length) * 10) / 10 : null,
  };
}

/** Fabrics by how many quote windows used them this month. */
export async function topFabrics(m: string, limit = 5) {
  const { from, to } = monthRange(m);
  const rows = await Quote.aggregate<{ _id: unknown; windows: number }>([
    { $match: { createdAt: { $gte: from, $lt: to } } },
    { $unwind: '$windows' },
    { $group: { _id: '$windows.fabricId', windows: { $sum: 1 } } },
    { $sort: { windows: -1 } }, { $limit: limit },
  ]);
  const fabrics = await Fabric.find({ _id: { $in: rows.map((r) => r._id) } }).select('name stockMetres lowStockAt').lean();
  const total = rows.reduce((s, r) => s + r.windows, 0) || 1;
  return rows.map((r) => {
    const f = fabrics.find((x) => String(x._id) === String(r._id));
    return { fabricId: r._id, name: f?.name ?? 'Unknown', windows: r.windows, share: Math.round((r.windows / total) * 100), stockMetres: f?.stockMetres ?? 0, lowStockAt: f?.lowStockAt ?? 10 };
  });
}

export async function monthlyStats(m: string) {
  const [now, before, top] = await Promise.all([monthNumbers(m), monthNumbers(prevMonth(m)), topFabrics(m)]);
  return { month: m, ...now, previous: before, change: { orders: now.orders - before.orders, quoteToOrder: now.quoteToOrder - before.quoteToOrder }, topFabrics: top };
}
