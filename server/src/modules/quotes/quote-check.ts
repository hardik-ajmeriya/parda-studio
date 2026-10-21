import { Fabric } from '../../models/Fabric.js';
import { Quote } from '../../models/Quote.js';

export interface Check { level: 'warn' | 'ok' | 'info'; text: string }

/** Plain rules a shop owner would check by hand before sending a quote. */
export async function checkQuote(quoteId: unknown): Promise<Check[]> {
  const q = await Quote.findById(quoteId).lean();
  if (!q) return [];
  const checks: Check[] = [];

  // 1. Size changes after the visit
  q.windows.forEach((w, i) => {
    const mw = w.measured?.widthCm, mh = w.measured?.heightCm;
    if (!mw && !mh) { checks.push({ level: 'warn', text: `Window ${i + 1} (${w.room}) is not measured yet. Price uses the customer’s size.` }); return; }
    const dw = (mw ?? w.widthCm) - w.widthCm, dh = (mh ?? w.heightCm) - w.heightCm;
    if (Math.abs(dw) >= 3 || Math.abs(dh) >= 3) {
      const part = [dw ? `${Math.abs(dw)} cm ${dw > 0 ? 'wider' : 'narrower'}` : '', dh ? `${Math.abs(dh)} cm ${dh > 0 ? 'taller' : 'shorter'}` : ''].filter(Boolean).join(' and ');
      checks.push({ level: 'warn', text: `Window ${i + 1} (${w.room}) is ${part} than the customer entered. Price updated.` });
    }
  });

  // 2. Stock: metres needed per fabric vs metres in stock
  const need = new Map<string, number>();
  for (const w of q.windows) {
    for (const l of w.lines ?? []) if (l.unit === 'm' && !/lining/i.test(l.item ?? '')) need.set(l.item ?? '', (need.get(l.item ?? '') ?? 0) + (l.qty ?? 0));
  }
  const fabrics = await Fabric.find({ name: { $in: [...need.keys()] } }).select('name stockMetres isActive').lean();
  for (const f of fabrics) {
    const m = Math.round((need.get(f.name) ?? 0) * 10) / 10;
    if (!f.isActive) checks.push({ level: 'warn', text: `${f.name} is hidden from the website. Check it is still available.` });
    if ((f.stockMetres ?? 0) < m) checks.push({ level: 'warn', text: `${f.name}: needs ${m} m, only ${f.stockMetres ?? 0} m in stock. Reorder or change fabric.` });
    else checks.push({ level: 'ok', text: `${f.name} in stock: ${f.stockMetres} m. Enough for ${m} m.` });
  }

  // 3. Discount
  if (q.subtotal && q.discountAmount && q.discountAmount / q.subtotal > 0.15) {
    checks.push({ level: 'warn', text: `Discount is ${Math.round((q.discountAmount / q.subtotal) * 100)}% of the price. Usual is under 15%.` });
  }

  // 4. Compare with recent quotes of the same size
  const n = q.windows.length;
  const similar = await Quote.find({ _id: { $ne: q._id }, windows: { $size: n }, createdAt: { $gte: new Date(Date.now() - 90 * 864e5) } }).select('total').lean();
  if (similar.length >= 3) {
    const avg = Math.round(similar.reduce((s, x) => s + (x.total ?? 0), 0) / similar.length);
    const diff = q.total && avg ? Math.round(((q.total - avg) / avg) * 100) : 0;
    checks.push({ level: Math.abs(diff) > 40 ? 'warn' : 'info', text: `Other ${n}-window quotes in the last 90 days average ₹${avg.toLocaleString('en-IN')}. This one is ${Math.abs(diff)}% ${diff >= 0 ? 'higher' : 'lower'}.` });
  } else {
    checks.push({ level: 'info', text: `Not enough ${n}-window quotes yet to compare prices.` });
  }
  return checks;
}
