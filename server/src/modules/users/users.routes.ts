import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { AppError, ok } from '../../lib/http.js';
import { toId } from '../../lib/ids.js';
import { User, publicUser } from '../../models/User.js';

const phone = z.string().trim().regex(/^\+?\d{10,13}$/, 'Enter a valid mobile number');
const password = z.string().min(8, 'At least 8 characters').max(100);
const createSchema = z.object({ name: z.string().trim().min(2).max(60), phone, role: z.enum(['owner', 'staff', 'fitter']), password });
const updateSchema = z.object({ name: z.string().trim().min(2).max(60).optional(), role: z.enum(['owner', 'staff', 'fitter']).optional(), isActive: z.boolean().optional(), password: password.optional() })
  .refine((b) => Object.values(b).some((v) => v !== undefined), { message: 'Nothing to update' });

export const usersRouter = Router();
usersRouter.use(requireAuth, requireRole('owner'));

usersRouter.get('/', async (_req, res) => {
  const users = await User.find().sort({ isActive: -1, role: 1, name: 1 }).lean();
  return ok(res, { items: users.map((u) => ({ ...publicUser(u), isActive: u.isActive, lastLoginAt: u.lastLoginAt ?? null })) });
});

usersRouter.post('/', validateBody(createSchema), async (req, res) => {
  const b = req.body as z.infer<typeof createSchema>;
  const p = b.phone.replace(/\s/g, '');
  const normal = /^\d{10}$/.test(p) ? `+91${p}` : p;
  if (await User.exists({ phone: normal })) throw new AppError(409, 'PHONE_TAKEN', 'Someone already uses this number', { phone: 'Already used' });
  const u = await User.create({ name: b.name, phone: normal, role: b.role, passwordHash: await bcrypt.hash(b.password, 12) });
  return ok(res, publicUser(u), 201);
});

usersRouter.patch('/:id', validateBody(updateSchema), async (req, res) => {
  const id = toId(req.params.id, 'User');
  const b = req.body as z.infer<typeof updateSchema>;
  if (String(id) === req.auth!.sub && (b.isActive === false || (b.role && b.role !== 'owner'))) {
    throw new AppError(400, 'SELF_LOCKOUT', 'You can’t remove your own owner access');
  }
  const u = await User.findById(id).select('+tokenVersion');
  if (!u) throw new AppError(404, 'NOT_FOUND', 'User not found');
  if (b.name) u.name = b.name;
  if (b.role) u.role = b.role;
  if (b.isActive !== undefined) u.isActive = b.isActive;
  if (b.password) u.passwordHash = await bcrypt.hash(b.password, 12);
  // A new password or switching someone off signs them out everywhere.
  if (b.password || b.isActive === false || b.role) u.tokenVersion = (u.tokenVersion ?? 0) + 1;
  await u.save();
  return ok(res, { ...publicUser(u), isActive: u.isActive });
});
