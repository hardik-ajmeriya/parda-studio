import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { ok } from '../../lib/http.js';
import { User, publicUser } from '../../models/User.js';

export const teamRouter = Router();
teamRouter.use(requireAuth, requireRole('owner', 'staff'));

// People you can assign visits to.
teamRouter.get('/', async (req, res) => {
  const filter: Record<string, unknown> = { isActive: true };
  if (['owner', 'staff', 'fitter'].includes(String(req.query.role))) filter.role = String(req.query.role);
  const users = await User.find(filter).sort({ role: 1, name: 1 }).lean();
  return ok(res, { items: users.map((u) => publicUser(u)) });
});
