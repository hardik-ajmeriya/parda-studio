import { Order } from '../../models/Order.js';
import { Fabric } from '../../models/Fabric.js';
import { todayIST } from '../../lib/time.js';
import { currentMonth, monthlyStats, topFabrics } from './stats.service.js';
import { aiEnabled, askClaude } from '../ai/claude.js';

export interface Insight { type: 'reorder' | 'late' | 'review' | 'balance'; title: string; text: string; ref?: unknown }

const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

/** Things the owner should act on this week. Plain rules, so they are always right about the numbers. */
export async function weeklyInsights(): Promise<Insight[]> {
  const today = todayIST();
  const out: Insight[] = [];

  for (const f of await topFabrics(currentMonth(), 5)) {
    if (f.share >= 20 && f.stockMetres <= f.lowStockAt * 2) {
      out.push({ type: 'reorder', title: `Reorder ${f.name}`, text: `${f.name} is in ${f.share}% of quotes this month. Only ${f.stockMetres} m left.`, ref: f.fabricId });
    }
  }
  const out0 = await Fabric.find({ isActive: true, stockMetres: { $lte: 0 }, category: { $nin: ['lining', 'blind'] } }).select('name').lean();
  for (const f of out0) out.push({ type: 'reorder', title: `${f.name} is out of stock`, text: `${f.name} shows on the website but has no stock. Hide it or reorder.`, ref: f._id });

  const atRisk = await Order.find({ stage: { $in: ['advance_paid', 'stitching'] }, dueDate: { $lte: addDays(today, 2) } }).select('number customer.name dueDate stage windowsCount').lean();
  for (const o of atRisk) {
    const late = (o.dueDate ?? '') < today;
    out.push({ type: 'late', title: `${o.customer.name}: ${late ? 'late' : 'due soon'}`, text: `${o.number} (${o.windowsCount} windows) is ${o.stage.replace(/_/g, ' ')} and ${late ? `was due ${o.dueDate}` : `is due ${o.dueDate}`}. Check with the tailor or tell the customer today.`, ref: o._id });
  }

  const noReview = await Order.find({ stage: { $in: ['fitted', 'closed'] }, reviewAskedAt: { $exists: false }, fittedAt: { $gte: new Date(Date.now() - 30 * 864e5) } }).select('_id').lean();
  if (noReview.length) out.push({ type: 'review', title: `${noReview.length} fitted ${noReview.length === 1 ? 'customer' : 'customers'} to ask for a review`, text: 'A short WhatsApp note after fitting brings more reviews.' });

  const dues = await Order.find({ stage: 'fitted', balance: { $gt: 0 } }).select('number customer.name balance').lean();
  for (const o of dues) out.push({ type: 'balance', title: `${o.customer.name}: ₹${o.balance} due`, text: `${o.number} is fitted but the balance is not paid yet.`, ref: o._id });
  return out;
}

/** Answers a free question about the shop from a small data snapshot. */
export async function askAboutShop(question: string) {
  const m = currentMonth();
  const [stats, insights, low] = await Promise.all([
    monthlyStats(m), weeklyInsights(),
    Fabric.find({ isActive: true }).select('name stockMetres lowStockAt pricePerMetre').sort({ stockMetres: 1 }).limit(10).lean(),
  ]);
  const pipeline = await Order.aggregate<{ _id: string; n: number }>([{ $group: { _id: '$stage', n: { $sum: 1 } } }]);
  const snapshot = { month: m, stats, pipeline: Object.fromEntries(pipeline.map((p) => [p._id, p.n])), lowestStock: low.map((f) => ({ name: f.name, metres: f.stockMetres })), todo: insights.map((i) => i.title) };

  if (aiEnabled) {
    try {
      const answer = await askClaude(
        'You help the owner of Parda Studio, a curtain shop in Rajkot. Answer the question in 1-3 short sentences using ONLY the data given. If the data cannot answer it, say what is missing. Amounts are in rupees (₹).',
        [{ role: 'user', content: `Data: ${JSON.stringify(snapshot)}\n\nQuestion: ${question}` }], 300);
      return { answer, ai: true, month: m };
    } catch (err) { console.error('Ask failed, using fallback:', (err as Error).message); }
  }
  const q = question.toLowerCase();
  const top = stats.topFabrics[0];
  let answer: string;
  if (/(fabric|sold|popular|best)/.test(q)) answer = top ? `${top.name} is the most picked fabric this month, in ${top.windows} windows (${top.share}% of quotes).` : 'No quotes yet this month.';
  else if (/(sale|revenue|earn|money)/.test(q)) answer = `Sales this month: ₹${stats.sales.toLocaleString('en-IN')} from ${stats.orders} orders.`;
  else if (/(order|how many)/.test(q)) answer = `${stats.orders} orders this month (${stats.change.orders >= 0 ? '+' : ''}${stats.change.orders} vs last month). ${stats.quoteToOrder}% of quotes became orders.`;
  else if (/(stock|low|reorder)/.test(q)) answer = `Lowest stock: ${low.slice(0, 3).map((f) => `${f.name} ${f.stockMetres} m`).join(', ')}.`;
  else answer = 'I can answer about top fabrics, sales, orders and stock. Add an AI key for any other question.';
  return { answer, ai: false, month: m };
}
