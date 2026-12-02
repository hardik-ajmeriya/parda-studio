import { Router, type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { env, isDemo } from '../config/env.js';
import { AppError, ok } from '../lib/http.js';
import { validateBody } from '../middleware/validate.js';
import { User, publicUser } from '../models/User.js';
import { issueTokens } from '../modules/auth/auth.controller.js';
import { DEMO_USERS, demoPhone, type DemoRole } from './demoData.js';
import { lastReset } from './demo.service.js';

export const demoRouter = Router();

// What the login page needs to show the "Try the demo" buttons.
demoRouter.get('/', async (_req, res) => {
  if (!isDemo) return ok(res, { enabled: false });
  const last = await lastReset();
  return ok(res, {
    enabled: true,
    resetsEveryHours: env.DEMO_RESET_HOURS,
    nextResetAt: last ? new Date(last.getTime() + env.DEMO_RESET_HOURS * 3600e3).toISOString() : null,
    roles: DEMO_USERS.filter((u) => u.key !== 'fitter2').map((u) => ({ role: u.key, name: u.name })),
  });
});

const demoLimiter = rateLimit({ windowMs: 15 * 60e3, limit: 40, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { success: false, error: { code: 'TOO_MANY_ATTEMPTS', message: 'Too many demo logins. Try again in a few minutes.' } } });

// One tap: sign in as the demo owner, staff member or fitter.
demoRouter.post('/login', demoLimiter, validateBody(z.object({ role: z.enum(['owner', 'staff', 'fitter']).default('owner') })), async (req, res) => {
  if (!isDemo) throw new AppError(404, 'NOT_FOUND', 'Not found');
  const user = await User.findOne({ phone: demoPhone(req.body.role as DemoRole), isActive: true }).select('+tokenVersion');
  if (!user) throw new AppError(503, 'DEMO_RESETTING', 'The demo is being reset. Try again in a minute.');
  user.lastLoginAt = new Date();
  await user.save();
  return ok(res, { accessToken: issueTokens(res, user), user: publicUser(user) });
});

// In the demo, visitors can change shop data (it resets), but not logins or the team.
const LOCKED = [/^\/api\/auth\/change-password/, /^\/api\/admin\/users/];
export function demoGuard(req: Request, _res: Response, next: NextFunction) {
  if (isDemo && req.method !== 'GET' && LOCKED.some((r) => r.test(req.originalUrl))) {
    return next(new AppError(403, 'DEMO_LOCKED', 'Passwords and the team can’t be changed in the demo. Everything else works.'));
  }
  return next();
}
