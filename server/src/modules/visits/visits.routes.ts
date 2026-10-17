import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import rateLimit from 'express-rate-limit';
import { validateBody } from '../../middleware/validate.js';
import { ok } from '../../lib/http.js';
import { Visit } from '../../models/Visit.js';
import { Quote } from '../../models/Quote.js';
import { Lead } from '../../models/Lead.js';
import { phone } from '../quotes/quotes.schemas.js';

// Today's date in shop time (India), as YYYY-MM-DD.
const todayIST = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

const bookSchema = z.object({
  quoteId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  customer: z.object({ name: z.string().trim().min(2, 'Enter your name').max(60), phone }),
  address: z.object({
    line1: z.string().trim().min(3, 'Enter your address').max(120),
    area: z.string().trim().min(2, 'Enter your area').max(60),
    city: z.string().trim().max(40).default('Rajkot'),
    pincode: z.string().regex(/^\d{6}$/, 'Enter a 6-digit pincode').optional(),
  }),
  preferredDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date')
    .refine((d) => d >= todayIST(), 'Pick today or a later date')
    .refine((d) => d <= new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10), 'Pick a date within 60 days'),
  slot: z.enum(['morning', 'afternoon', 'evening']),
  windowsCount: z.number().int().min(1).max(50).default(1),
  needs: z.array(z.enum(['curtains', 'sheers', 'blinds', 'tracks'])).default([]),
});

const limiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { success: false, error: { code: 'TOO_MANY_REQUESTS', message: 'Too many bookings from this device. Please call us.' } } });

export const visitsPublicRouter = Router();

visitsPublicRouter.post('/book', limiter, validateBody(bookSchema), async (req, res) => {
  const b = req.body as z.infer<typeof bookSchema>;
  let leadId: Types.ObjectId | undefined;
  let quoteId: Types.ObjectId | undefined;
  if (b.quoteId) {
    const quote = await Quote.findById(b.quoteId).select('leadId').lean();
    if (quote) { quoteId = quote._id; leadId = quote.leadId ?? undefined; }
  }
  if (!leadId) {
    const lead = await Lead.create({ customer: { ...b.customer, area: b.address.area }, source: 'website', need: `Visit for ${b.windowsCount} window(s)`, quoteId });
    leadId = lead._id;
  }
  await Lead.updateOne({ _id: leadId }, { status: 'visit_booked' });
  const visit = await Visit.create({
    type: 'measure', leadId, quoteId, customer: b.customer, address: b.address, date: b.preferredDate, slot: b.slot,
    windowsCount: b.windowsCount, needs: b.needs, status: 'requested',
  });
  return ok(res, { _id: visit._id, date: visit.date, slot: visit.slot, status: visit.status,
    message: 'Thank you. We will call you to confirm the time.' }, 201);
});
