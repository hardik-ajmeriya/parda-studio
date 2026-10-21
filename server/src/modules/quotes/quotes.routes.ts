import { Router } from 'express';
import crypto from 'node:crypto';
import type { Types } from 'mongoose';
import rateLimit from 'express-rate-limit';
import { validateBody } from '../../middleware/validate.js';
import { AppError, ok } from '../../lib/http.js';
import { Quote } from '../../models/Quote.js';
import { Lead } from '../../models/Lead.js';
import { nextNumber } from '../../models/Counter.js';
import { createQuoteSchema, estimateSchema } from './quotes.schemas.js';
import { streamQuotePdf } from './quote-pdf.js';
import { getShopSettings } from '../../models/ShopSettings.js';
import { priceWindows } from './quotes.service.js';
import { loadLeadDetail, makeSummary } from '../leads/leads.service.js';

/** Fire-and-forget: the lead appears at once; the AI summary fills in a moment later. */
function summariseInBackground(id: Types.ObjectId) {
  void loadLeadDetail(id).then(makeSummary).then((aiSummary) => Lead.updateOne({ _id: id }, { aiSummary }))
    .catch((err) => console.error('Lead summary failed:', err.message));
}

const createLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { success: false, error: { code: 'TOO_MANY_REQUESTS', message: 'Too many quotes from this device. Please call us instead.' } } });

export const quotesRouter = Router();

quotesRouter.post('/estimate', validateBody(estimateSchema), async (req, res) => {
  return ok(res, await priceWindows(req.body.windows));
});

quotesRouter.post('/', createLimiter, validateBody(createQuoteSchema), async (req, res) => {
  const { customer, windows, source, wantsVisit } = req.body;
  const priced = await priceWindows(windows, null, { needStock: (await getShopSettings()).blockOutOfStockQuotes });
  const lead = await Lead.create({
    customer, source, status: 'new',
    need: `${windows.length} window${windows.length > 1 ? 's' : ''} · ${[...new Set(windows.map((w: { product: string }) => w.product.replace('_', ' + ')))].join(', ')}`,
  });
  const quote = await Quote.create({
    number: await nextNumber('quote', 'QT'),
    publicToken: crypto.randomBytes(18).toString('base64url'),
    customer, source, wantsVisit, leadId: lead._id, status: 'submitted',
    windows: priced.windows, subtotal: priced.subtotal, gstPercent: priced.gstPercent, gst: priced.gst, total: priced.total,
    validUntil: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
  });
  lead.quoteId = quote._id;
  await lead.save();
  summariseInBackground(lead._id);
  return ok(res, { _id: quote._id, number: quote.number, publicToken: quote.publicToken, leadId: lead._id, total: quote.total, windows: quote.windows, validUntil: quote.validUntil }, 201);
});

quotesRouter.get('/public/:token', async (req, res) => {
  const quote = await Quote.findOne({ publicToken: req.params.token })
    .select('number customer.name windows subtotal discountAmount gstPercent gst total advancePercent status validUntil createdAt')
    .populate('windows.fabricId', 'name slug images colours')
    .populate('windows.sheerFabricId', 'name slug')
    .lean();
  if (!quote) throw new AppError(404, 'NOT_FOUND', 'Quote not found');
  return ok(res, quote);
});

quotesRouter.get('/public/:token/pdf', async (req, res) => {
  const quote = await Quote.findOne({ publicToken: req.params.token }).lean();
  if (!quote) throw new AppError(404, 'NOT_FOUND', 'Quote not found');
  streamQuotePdf(quote as never, res);
});
