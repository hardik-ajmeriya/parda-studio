import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { validateBody } from '../../middleware/validate.js';
import { requireAuth } from '../../middleware/auth.js';
import { loginSchema } from './auth.schemas.js';
import { changePassword, login, logout, me, refresh } from './auth.controller.js';
import { z } from 'zod';

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, error: { code: 'TOO_MANY_ATTEMPTS', message: 'Too many login attempts. Try again in 15 minutes.' } },
});

export const authRouter = Router();
authRouter.post('/login', loginLimiter, validateBody(loginSchema), login);
authRouter.post('/refresh', refresh);
authRouter.get('/me', requireAuth, me);
authRouter.post('/logout', requireAuth, logout);
authRouter.post('/change-password', requireAuth, loginLimiter, validateBody(z.object({ current: z.string().min(1), next: z.string().min(8, 'At least 8 characters').max(100) })), changePassword);
