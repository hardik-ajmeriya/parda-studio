import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { AppError, ok } from '../../lib/http.js';
import { toId } from '../../lib/ids.js';
import { todayIST } from '../../lib/time.js';
import { Visit } from '../../models/Visit.js';
import { Quote } from '../../models/Quote.js';
import { Lead } from '../../models/Lead.js';
import { User } from '../../models/User.js';
import { phone } from '../quotes/quotes.schemas.js';
import { planRoute, slotOf } from './route-plan.js';

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm, e.g. 15:00');
const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const address = z.object({ line1: z.string().trim().max(120).optional(), area: z.string().trim().min(2).max(60), city: z.string().trim().max(40).default('Rajkot'), pincode: z.string().regex(/^\d{6}$/).optional() });

const listQuery = z.object({
  from: ymd.optional(), to: ymd.optional(),
  assignedTo: objectId.optional(),
  type: z.enum(['measure', 'fitting', 'samples']).optional(),
  status: z.enum(['requested', 'booked', 'done', 'cancelled']).optional(),
});
const createSchema = z.object({
  type: z.enum(['measure', 'fitting', 'samples']),
  quoteId: objectId.optional(),
  leadId: objectId.optional(),
  orderId: objectId.optional(),
  customer: z.object({ name: z.string().trim().min(2).max(60), phone }).optional(),
  date: ymd.refine((d) => d >= todayIST(), 'Pick today or a later date'),
  startTime: hhmm,
  durationMin: z.number().int().min(15).max(480).default(60),
  assignedTo: objectId.optional(),
  address: address.optional(),
  notes: z.string().trim().max(500).optional(),
});
const updateSchema = z.object({
  status: z.enum(['requested', 'booked', 'done', 'cancelled']).optional(),
  date: ymd.optional(),
  startTime: hhmm.optional(),
  durationMin: z.number().int().min(15).max(480).optional(),
  assignedTo: objectId.nullable().optional(),
  notes: z.string().trim().max(1000).optional(),
  samplesShown: z.array(z.string().trim().max(40)).max(30).optional(),
}).refine((b) => Object.values(b).some((v) => v !== undefined), { message: 'Nothing to update' });
const routeSchema = z.object({ date: ymd, assignedTo: objectId.optional(), startFrom: z.literal('shop').default('shop') });

const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

async function checkFitter(id?: string | null) {
  if (!id) return;
  if (!(await User.exists({ _id: id, isActive: true }))) throw new AppError(400, 'VALIDATION_ERROR', 'Team member not found', { assignedTo: 'Pick someone from the team' });
}

export const adminVisitsRouter = Router();
adminVisitsRouter.use(requireAuth, requireRole('owner', 'staff'));

adminVisitsRouter.get('/', async (req, res) => {
  const parsed = listQuery.safeParse(Object.fromEntries(Object.entries(req.query).filter(([, v]) => v !== '')));
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Bad filter', Object.fromEntries(parsed.error.issues.map((i) => [i.path.join('.'), i.message])));
  const from = parsed.data.from ?? todayIST();
  const to = parsed.data.to ?? addDays(from, 6);
  if (to < from || addDays(from, 42) < to) throw new AppError(400, 'VALIDATION_ERROR', 'Pick up to 6 weeks', { to: 'Must be after "from" and within 6 weeks' });
  const filter: Record<string, unknown> = { date: { $gte: from, $lte: to } };
  if (parsed.data.assignedTo) filter.assignedTo = new Types.ObjectId(parsed.data.assignedTo);
  if (parsed.data.type) filter.type = parsed.data.type;
  filter.status = parsed.data.status ?? { $ne: 'cancelled' };
  const items = await Visit.find(filter).sort({ date: 1, startTime: 1, createdAt: 1 }).populate('assignedTo', 'name role').lean();
  const days: Record<string, number> = {};
  for (let d = from; d <= to; d = addDays(d, 1)) days[d] = 0;
  for (const v of items) days[v.date] = (days[v.date] ?? 0) + 1;
  const needTime = items.filter((v) => v.status === 'requested').length;
  return ok(res, { from, to, items: items.map((v) => ({ ...v, slot: slotOf(v as never) })), days, needTime });
});

adminVisitsRouter.post('/', validateBody(createSchema), async (req, res) => {
  const b = req.body as z.infer<typeof createSchema>;
  let customer = b.customer, addr = b.address, leadId = b.leadId ? new Types.ObjectId(b.leadId) : undefined;
  if (b.quoteId) {
    const q = await Quote.findById(b.quoteId).select('customer leadId').lean();
    if (!q) throw new AppError(400, 'VALIDATION_ERROR', 'Quote not found', { quoteId: 'Quote not found' });
    customer ??= { name: q.customer.name, phone: q.customer.phone };
    addr ??= q.customer.area ? { area: q.customer.area, city: q.customer.city ?? 'Rajkot' } : undefined;
    leadId ??= q.leadId ?? undefined;
  }
  if (!customer) throw new AppError(400, 'VALIDATION_ERROR', 'Who is this visit for?', { customer: 'Pick a quote or enter the customer' });
  if (!addr) throw new AppError(400, 'VALIDATION_ERROR', 'Where is this visit?', { 'address.area': 'Enter the area' });
  await checkFitter(b.assignedTo);
  const visit = await Visit.create({ ...b, customer, address: addr, leadId, status: 'booked' });
  if (leadId && b.type === 'measure') await Lead.updateOne({ _id: leadId, status: { $in: ['new', 'called'] } }, { status: 'visit_booked' });
  return ok(res, visit, 201);
});

adminVisitsRouter.post('/route-plan', validateBody(routeSchema), async (req, res) => {
  const b = req.body as z.infer<typeof routeSchema>;
  const filter: Record<string, unknown> = { date: b.date, status: { $in: ['requested', 'booked'] } };
  if (b.assignedTo) filter.assignedTo = new Types.ObjectId(b.assignedTo);
  const visits = await Visit.find(filter).select('type slot startTime customer address quoteId assignedTo status').lean();
  const plan = planRoute(visits as never[]);

  // Samples to carry: the fabrics customers picked in their quotes.
  const quoteIds = visits.map((v) => v.quoteId).filter(Boolean);
  const quotes = quoteIds.length ? await Quote.find({ _id: { $in: quoteIds } }).select('windows.fabricId windows.sheerFabricId windows.colour')
    .populate('windows.fabricId', 'name').populate('windows.sheerFabricId', 'name').lean() : [];
  const samples = [...new Set(quotes.flatMap((q) => q.windows.flatMap((w) => [
    (w.fabricId as unknown as { name?: string } | null)?.name, (w.sheerFabricId as unknown as { name?: string } | null)?.name,
  ]).filter(Boolean) as string[]))].sort();

  const note = !visits.length ? 'No visits on this day.'
    : plan.changed && plan.minutesSaved > 0 ? `This order saves about ${plan.minutesSaved} min of driving. Morning, afternoon and evening times are kept.`
    : 'The booked order is already the shortest.';
  return ok(res, {
    date: b.date, note, minutesSaved: plan.minutesSaved, km: plan.km, samples, unknownAreas: plan.unknownAreas,
    stops: (plan.stops as unknown as { _id: unknown; type: string; startTime?: string; customer: { name: string }; address?: { area?: string } }[])
      .map((s, i) => ({ order: i + 1, _id: s._id, type: s.type, slot: slotOf(s as never), startTime: s.startTime ?? null, name: s.customer.name, area: s.address?.area ?? null })),
    approximate: true,
  });
});

adminVisitsRouter.patch('/:id', validateBody(updateSchema), async (req, res) => {
  const b = req.body as z.infer<typeof updateSchema>;
  await checkFitter(b.assignedTo);
  const set: Record<string, unknown> = { ...b };
  // Giving a requested visit a time confirms it.
  if (b.startTime && !b.status) set.status = 'booked';
  const visit = await Visit.findByIdAndUpdate(toId(req.params.id, 'Visit'), { $set: set }, { new: true, runValidators: true }).populate('assignedTo', 'name role').lean();
  if (!visit) throw new AppError(404, 'NOT_FOUND', 'Visit not found');
  return ok(res, visit);
});
