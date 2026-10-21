import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { AppError, ok } from '../../lib/http.js';
import { toId } from '../../lib/ids.js';
import { todayIST } from '../../lib/time.js';
import { nextNumber } from '../../models/Counter.js';
import { Order, STAGES } from '../../models/Order.js';
import { Quote } from '../../models/Quote.js';
import { Lead } from '../../models/Lead.js';

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
const payment = z.object({ amount: z.number().int().min(1, 'Enter an amount'), method: z.enum(['cash', 'upi', 'card', 'bank']), reference: z.string().trim().max(60).optional() });
const createSchema = z.object({ quoteId: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id'), advance: payment, dueDate: ymd.refine((d) => d >= todayIST(), 'Pick today or a later date') });
const stageSchema = z.object({ stage: z.enum([...STAGES, 'cancelled']), note: z.string().trim().max(300).optional(), dueDate: ymd.optional() });

export const ordersRouter = Router();
ordersRouter.use(requireAuth, requireRole('owner', 'staff'));

ordersRouter.post('/', validateBody(createSchema), async (req, res) => {
  const b = req.body as z.infer<typeof createSchema>;
  const quote = await Quote.findById(b.quoteId);
  if (!quote) throw new AppError(400, 'VALIDATION_ERROR', 'Quote not found', { quoteId: 'Quote not found' });
  if (await Order.exists({ quoteId: quote._id })) throw new AppError(409, 'ALREADY_ORDERED', 'This quote already has an order');
  const total = quote.total ?? 0;
  if (b.advance.amount > total) throw new AppError(400, 'VALIDATION_ERROR', 'Advance is more than the total', { 'advance.amount': `Max ₹${total}` });
  const order = await Order.create({
    number: await nextNumber('order', 'OR'), quoteId: quote._id, leadId: quote.leadId, customer: quote.customer,
    windowsCount: quote.windows.length, stage: 'advance_paid', dueDate: b.dueDate, total,
    payments: [{ ...b.advance, by: req.auth!.sub }], paid: b.advance.amount, balance: total - b.advance.amount,
    timeline: [{ stage: 'advance_paid', note: `Advance ₹${b.advance.amount} by ${b.advance.method}`, by: req.auth!.sub }],
  });
  quote.status = 'accepted';
  await quote.save();
  if (quote.leadId) await Lead.updateOne({ _id: quote.leadId }, { status: 'won' });
  return ok(res, order, 201);
});

// Board: one column per stage, plus quotes that were sent but not ordered yet.
ordersRouter.get('/', async (req, res) => {
  const stage = String(req.query.stage ?? '');
  const filter: Record<string, unknown> = stage && [...STAGES, 'cancelled'].includes(stage as never) ? { stage } : { stage: { $nin: ['closed', 'cancelled'] } };
  const [orders, quoteSent] = await Promise.all([
    Order.find(filter).sort({ dueDate: 1, createdAt: 1 }).limit(Math.min(Number(req.query.limit) || 50, 200))
      .select('number customer windowsCount stage dueDate total paid balance fittedAt reviewAskedAt createdAt').lean(),
    stage ? [] : Quote.find({ status: 'sent' }).sort({ sentAt: -1 }).limit(50).select('number customer total windows.room sentAt').lean(),
  ]);
  const today = todayIST();
  const items = orders.map((o) => ({
    ...o,
    late: !!o.dueDate && o.dueDate < today && ['advance_paid', 'stitching', 'ready_to_fit'].includes(o.stage),
    dueSoon: !!o.dueDate && o.dueDate >= today && o.dueDate <= new Date(Date.parse(today) + 2 * 864e5).toISOString().slice(0, 10) && ['advance_paid', 'stitching'].includes(o.stage),
  }));
  const columns = Object.fromEntries(STAGES.filter((s) => s !== 'closed').map((s) => [s, items.filter((o) => o.stage === s)]));
  return ok(res, {
    items, columns,
    quoteSent: quoteSent.map((q) => ({ _id: q._id, number: q.number, customer: q.customer, total: q.total, windowsCount: q.windows.length, sentAt: q.sentAt })),
  });
});

ordersRouter.get('/:id', async (req, res) => {
  const o = await Order.findById(toId(req.params.id, 'Order')).populate('timeline.by', 'name').lean();
  if (!o) throw new AppError(404, 'NOT_FOUND', 'Order not found');
  return ok(res, o);
});

ordersRouter.patch('/:id/stage', validateBody(stageSchema), async (req, res) => {
  const b = req.body as z.infer<typeof stageSchema>;
  const o = await Order.findById(toId(req.params.id, 'Order'));
  if (!o) throw new AppError(404, 'NOT_FOUND', 'Order not found');
  if (o.stage === 'closed' || o.stage === 'cancelled') throw new AppError(409, 'ORDER_FINISHED', 'This order is already finished');
  const from = STAGES.indexOf(o.stage as never), to = STAGES.indexOf(b.stage as never);
  // Forward any number of steps, back one step (fixing a mistake), or cancel.
  if (b.stage !== 'cancelled' && (to === from || to < from - 1)) {
    throw new AppError(400, 'BAD_STAGE', `Can’t move from ${o.stage.replace(/_/g, ' ')} to ${b.stage.replace(/_/g, ' ')}`);
  }
  if (b.stage === 'closed' && o.balance > 0) throw new AppError(400, 'BALANCE_DUE', `₹${o.balance} is still due. Add the payment first.`);
  o.stage = b.stage;
  if (b.dueDate) o.dueDate = b.dueDate;
  if (b.stage === 'fitted') o.fittedAt = new Date();
  o.timeline.push({ stage: b.stage, note: b.note, by: req.auth!.sub } as never);
  await o.save();
  return ok(res, o);
});

ordersRouter.post('/:id/payments', validateBody(payment), async (req, res) => {
  const b = req.body as z.infer<typeof payment>;
  const o = await Order.findById(toId(req.params.id, 'Order'));
  if (!o) throw new AppError(404, 'NOT_FOUND', 'Order not found');
  if (o.stage === 'cancelled') throw new AppError(409, 'ORDER_FINISHED', 'This order is cancelled');
  if (b.amount > o.balance) throw new AppError(400, 'VALIDATION_ERROR', 'More than the balance', { amount: `Balance is ₹${o.balance}` });
  o.payments.push({ ...b, by: req.auth!.sub } as never);
  o.paid += b.amount;
  o.balance = o.total - o.paid;
  o.timeline.push({ stage: o.stage, note: `Payment ₹${b.amount} by ${b.method}`, by: req.auth!.sub } as never);
  await o.save();
  return ok(res, { _id: o._id, paid: o.paid, balance: o.balance, payments: o.payments }, 201);
});
