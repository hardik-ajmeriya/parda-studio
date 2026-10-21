import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { AppError, ok } from '../../lib/http.js';
import { toId } from '../../lib/ids.js';
import { env } from '../../config/env.js';
import { Quote } from '../../models/Quote.js';
import { Lead } from '../../models/Lead.js';
import { priceWindows, type PriceableWindow } from './quotes.service.js';
import { checkQuote } from './quote-check.js';
import { streamQuotePdf } from './quote-pdf.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const listQuery = z.object({
  status: z.enum(['submitted', 'draft', 'sent', 'accepted', 'expired']).optional(),
  q: z.string().trim().max(60).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
const windowPatch = z.object({
  measured: z.object({ widthCm: z.number().min(30).max(1200), heightCm: z.number().min(30).max(600) }).optional(),
  fabricId: objectId.optional(),
  sheerFabricId: objectId.nullable().optional(),
  colour: z.string().max(30).optional(),
  style: z.enum(['eyelet', 'pinch_pleat', 'ripple_fold']).optional(),
  lining: z.enum(['none', 'standard', 'dimout', 'blackout']).optional(),
  hardware: z.enum(['rod', 'track', 'own']).optional(),
  photos: z.array(z.string().max(300)).max(10).optional(),
});
const quotePatch = z.object({
  discount: z.object({ type: z.enum(['flat', 'percent']), value: z.number().min(0) }).optional(),
  advancePercent: z.number().int().min(0).max(100).optional(),
  validDays: z.number().int().min(1).max(90).optional(),
  notes: z.string().trim().max(1000).optional(),
});
const sendSchema = z.object({
  channel: z.literal('whatsapp'),
  language: z.enum(['en', 'gu', 'hi']).default('en'),
  message: z.string().trim().min(5).max(1000),
  attachPdf: z.boolean().default(true),
});

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

type QuoteDoc = Awaited<ReturnType<typeof findQuote>>;
/** Re-prices every window and the totals from the current fabrics and price rules, then marks it a draft. */
async function reprice(q: QuoteDoc) {
  const input = q.windows.map((w) => ({ ...w.toObject(), fabricId: String(w.fabricId), sheerFabricId: w.sheerFabricId ? String(w.sheerFabricId) : undefined })) as unknown as PriceableWindow[];
  const disc = q.discount?.value ? { type: (q.discount.type ?? 'flat') as 'flat' | 'percent', value: q.discount.value } : null;
  const p = await priceWindows(input, disc, { activeOnly: false }); // the shop may quote hidden fabrics
  p.windows.forEach((pw, i) => { q.windows[i].lines = pw.lines as never; q.windows[i].total = pw.total; });
  q.set({ subtotal: p.subtotal, discountAmount: p.discountAmount, gstPercent: p.gstPercent, gst: p.gst, total: p.total });
  if (q.status === 'submitted') q.status = 'draft';
}

async function findQuote(id: unknown) {
  const q = await Quote.findById(toId(id, 'Quote'));
  if (!q) throw new AppError(404, 'NOT_FOUND', 'Quote not found');
  return q;
}

export const adminQuotesRouter = Router();
adminQuotesRouter.use(requireAuth, requireRole('owner', 'staff'));

adminQuotesRouter.get('/', async (req, res) => {
  const parsed = listQuery.safeParse(Object.fromEntries(Object.entries(req.query).filter(([, v]) => v !== '')));
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Bad filter');
  const { status, q, page, limit } = parsed.data;
  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;
  if (q) { const r = new RegExp(escape(q), 'i'); filter.$or = [{ number: r }, { 'customer.name': r }, { 'customer.phone': r }]; }
  const [items, total] = await Promise.all([
    Quote.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
      .select('number customer status total windows.room windows.product source createdAt validUntil sentAt').lean(),
    Quote.countDocuments(filter),
  ]);
  return ok(res, { items: items.map((i) => ({ ...i, windowsCount: i.windows.length })), total, page, limit });
});

adminQuotesRouter.get('/:id', async (req, res) => {
  const q = await Quote.findById(toId(req.params.id, 'Quote'))
    .populate('windows.fabricId', 'name slug colours images stockMetres').populate('windows.sheerFabricId', 'name slug stockMetres').lean();
  if (!q) throw new AppError(404, 'NOT_FOUND', 'Quote not found');
  return ok(res, q);
});

adminQuotesRouter.patch('/:id/windows/:windowId', validateBody(windowPatch), async (req, res) => {
  const q = await findQuote(req.params.id);
  const w = q.windows.id(String(req.params.windowId));
  if (!w) throw new AppError(404, 'NOT_FOUND', 'Window not found');
  const b = req.body as z.infer<typeof windowPatch>;
  if (b.measured) w.measured = b.measured;
  for (const k of ['fabricId', 'colour', 'style', 'lining', 'hardware', 'photos'] as const) if (b[k] !== undefined) w.set(k, b[k]);
  if (b.sheerFabricId !== undefined) w.set('sheerFabricId', b.sheerFabricId ?? undefined);
  await reprice(q);
  await q.save();
  return ok(res, q);
});

adminQuotesRouter.patch('/:id', validateBody(quotePatch), async (req, res) => {
  const q = await findQuote(req.params.id);
  const b = req.body as z.infer<typeof quotePatch>;
  if (b.discount) q.set('discount', b.discount);
  if (b.advancePercent !== undefined) q.advancePercent = b.advancePercent;
  if (b.validDays) q.validUntil = new Date(Date.now() + b.validDays * 864e5);
  if (b.notes !== undefined) q.notes = b.notes;
  await reprice(q);
  await q.save();
  return ok(res, q);
});

adminQuotesRouter.post('/:id/ai-check', async (req, res) => {
  const q = await findQuote(req.params.id);
  return ok(res, { checks: await checkQuote(q._id), checkedAt: new Date() });
});

adminQuotesRouter.post('/:id/send', validateBody(sendSchema), async (req, res) => {
  const q = await findQuote(req.params.id);
  const b = req.body as z.infer<typeof sendSchema>;
  // The customer's private quote page; it holds the PDF download too.
  const base = env.CORS_ORIGIN.split(',')[0].replace(/\/$/, '');
  const quoteUrl = `${base}/quote/${q.publicToken}`;
  const text = b.attachPdf ? `${b.message}\n\n${quoteUrl}` : b.message;
  const phone = q.customer.phone.replace(/\D/g, '').replace(/^(\d{10})$/, '91$1');
  const whatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
  q.status = 'sent';
  q.set('sentAt', new Date());
  await q.save();
  if (q.leadId) await Lead.updateOne({ _id: q.leadId, status: { $in: ['new', 'called', 'visit_booked'] } }, { status: 'quote_sent' });
  return ok(res, { status: q.status, whatsappUrl, quoteUrl, message: text });
});

adminQuotesRouter.get('/:id/pdf', async (req, res) => {
  const q = await Quote.findById(toId(req.params.id, 'Quote')).lean();
  if (!q) throw new AppError(404, 'NOT_FOUND', 'Quote not found');
  streamQuotePdf(q as never, res);
});
