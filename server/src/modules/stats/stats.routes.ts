import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { AppError, ok } from '../../lib/http.js';
import { currentMonth, monthlyStats } from './stats.service.js';
import { askAboutShop, weeklyInsights } from './insights.js';

export const statsRouter = Router();
statsRouter.use(requireAuth, requireRole('owner', 'staff'));

statsRouter.get('/stats/monthly', async (req, res) => {
  const m = String(req.query.month || currentMonth());
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) throw new AppError(400, 'VALIDATION_ERROR', 'Use month=YYYY-MM', { month: 'Use YYYY-MM' });
  return ok(res, await monthlyStats(m));
});

statsRouter.get('/ai/insights', async (_req, res) => ok(res, { items: await weeklyInsights(), generatedAt: new Date() }));

statsRouter.post('/ai/ask', validateBody(z.object({ question: z.string().trim().min(3, 'Ask a question').max(300) })), async (req, res) =>
  ok(res, await askAboutShop(req.body.question)));
