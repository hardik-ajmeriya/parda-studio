import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { AppError, ok } from '../../lib/http.js';
import { toId } from '../../lib/ids.js';
import { startOfTodayIST, todayIST } from '../../lib/time.js';
import { Lead } from '../../models/Lead.js';
import { Visit } from '../../models/Visit.js';
import { Quote } from '../../models/Quote.js';
import { customerInput } from '../quotes/quotes.schemas.js';
import { loadLeadDetail, makeReply, makeSummary } from './leads.service.js';

const STATUSES = ['new', 'called', 'visit_booked', 'quote_sent', 'won', 'lost'] as const;
const SOURCES = ['website', 'ai_chat', 'whatsapp', 'walk_in', 'call'] as const;

const listQuery = z.object({
  status: z.enum(STATUSES).optional(),
  source: z.enum(SOURCES).optional(),
  q: z.string().trim().max(60).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
const createSchema = z.object({
  customer: customerInput,
  source: z.enum(['walk_in', 'call', 'whatsapp']),
  need: z.string().trim().max(200).optional(),
  notes: z.string().trim().max(1000).optional(),
});
const updateSchema = z.object({
  status: z.enum(STATUSES).optional(),
  notes: z.string().trim().max(1000).optional(),
}).refine((b) => b.status !== undefined || b.notes !== undefined, { message: 'Nothing to update' });
const replySchema = z.object({
  language: z.enum(['en', 'gu', 'hi']).default('en'),
  tone: z.enum(['friendly', 'formal', 'short']).default('friendly'),
  goal: z.enum(['book_visit', 'send_quote', 'follow_up']).default('book_visit'),
  maxWords: z.number().int().min(10).max(120).default(40),
});

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const leadsRouter = Router();
leadsRouter.use(requireAuth, requireRole('owner', 'staff'));

leadsRouter.get('/', async (req, res) => {
  const parsed = listQuery.safeParse(Object.fromEntries(Object.entries(req.query).filter(([, v]) => v !== '')));
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Bad filter', Object.fromEntries(parsed.error.issues.map((i) => [i.path.join('.'), i.message])));
  const { status, source, q, page, limit } = parsed.data;
  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;
  if (source) filter.source = source;
  if (q) { const r = new RegExp(escape(q), 'i'); filter.$or = [{ 'customer.name': r }, { 'customer.phone': r }, { 'customer.area': r }]; }

  const [items, total, byStatus, newToday, visitsToday, quotesWaiting] = await Promise.all([
    Lead.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
      .select('customer source status need quoteId aiSummary.chance aiSummary.nextStep createdAt')
      .populate('quoteId', 'number total').lean(),
    Lead.countDocuments(filter),
    Lead.aggregate<{ _id: string; n: number }>([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    Lead.countDocuments({ createdAt: { $gte: startOfTodayIST() } }),
    Visit.countDocuments({ date: todayIST(), status: { $in: ['requested', 'booked'] } }),
    Quote.countDocuments({ status: { $in: ['submitted', 'draft'] } }),
  ]);
  const counts = Object.fromEntries(STATUSES.map((s) => [s, byStatus.find((b) => b._id === s)?.n ?? 0]));
  return ok(res, { items, total, page, limit, counts, stats: { newToday, visitsToday, quotesWaiting } });
});

leadsRouter.post('/', validateBody(createSchema), async (req, res) => {
  const lead = await Lead.create({ ...req.body, status: 'new' });
  return ok(res, lead, 201);
});

leadsRouter.get('/:id', async (req, res) => ok(res, await loadLeadDetail(toId(req.params.id, 'Lead'))));

leadsRouter.patch('/:id', validateBody(updateSchema), async (req, res) => {
  const lead = await Lead.findByIdAndUpdate(toId(req.params.id, 'Lead'), { $set: req.body }, { returnDocument: 'after', runValidators: true }).lean();
  if (!lead) throw new AppError(404, 'NOT_FOUND', 'Lead not found');
  return ok(res, lead);
});

leadsRouter.post('/:id/ai-summary', async (req, res) => {
  const id = toId(req.params.id, 'Lead');
  const aiSummary = await makeSummary(await loadLeadDetail(id));
  await Lead.updateOne({ _id: id }, { aiSummary });
  return ok(res, aiSummary);
});

leadsRouter.post('/:id/ai-reply', validateBody(replySchema), async (req, res) => {
  const detail = await loadLeadDetail(toId(req.params.id, 'Lead'));
  return ok(res, await makeReply(detail, req.body));
});
