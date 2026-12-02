import type { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { User, publicUser } from '../../models/User.js';
import { AppError, ok } from '../../lib/http.js';
import {
  REFRESH_COOKIE, clearRefreshCookie, setRefreshCookie, signAccessToken, signRefreshToken, verifyRefreshToken, type Role,
} from '../../lib/tokens.js';

const BAD_LOGIN = new AppError(401, 'INVALID_LOGIN', 'Mobile number or password is wrong');

export function issueTokens(res: Response, user: { _id: unknown; role: string; tokenVersion?: number | null }) {
  const sub = String(user._id);
  setRefreshCookie(res, signRefreshToken({ sub, v: user.tokenVersion ?? 0 }));
  return signAccessToken({ sub, role: user.role as Role });
}

export async function login(req: Request, res: Response) {
  const { phone, password } = req.body as { phone: string; password: string };
  const user = await User.findOne({ phone }).select('+passwordHash +tokenVersion');
  if (!user || !user.isActive) throw BAD_LOGIN;
  if (!(await bcrypt.compare(password, user.passwordHash))) throw BAD_LOGIN;
  user.lastLoginAt = new Date();
  await user.save();
  const accessToken = issueTokens(res, user);
  return ok(res, { accessToken, user: publicUser(user) });
}

export async function refresh(req: Request, res: Response) {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (!token) throw new AppError(401, 'NO_REFRESH_TOKEN', 'Please log in again');
  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    clearRefreshCookie(res);
    throw new AppError(401, 'REFRESH_INVALID', 'Please log in again');
  }
  const user = await User.findById(payload.sub).select('+tokenVersion');
  if (!user || !user.isActive || (user.tokenVersion ?? 0) !== payload.v) {
    clearRefreshCookie(res);
    throw new AppError(401, 'REFRESH_INVALID', 'Please log in again');
  }
  const accessToken = issueTokens(res, user);
  return ok(res, { accessToken, user: publicUser(user) });
}

export async function me(req: Request, res: Response) {
  const user = await User.findById(req.auth!.sub);
  if (!user || !user.isActive) throw new AppError(401, 'UNAUTHORIZED', 'Login required');
  return ok(res, publicUser(user));
}

export async function logout(req: Request, res: Response) {
  // Bumping tokenVersion signs this user out of every device.
  await User.updateOne({ _id: req.auth!.sub }, { $inc: { tokenVersion: 1 } });
  clearRefreshCookie(res);
  res.status(204).end();
}

export async function changePassword(req: Request, res: Response) {
  const { current, next } = req.body as { current: string; next: string };
  const user = await User.findById(req.auth!.sub).select('+passwordHash +tokenVersion');
  if (!user || !(await bcrypt.compare(current, user.passwordHash))) throw new AppError(400, 'VALIDATION_ERROR', 'Current password is wrong', { current: 'Current password is wrong' });
  user.passwordHash = await bcrypt.hash(next, 12);
  user.tokenVersion = (user.tokenVersion ?? 0) + 1; // sign out other devices
  await user.save();
  const accessToken = issueTokens(res, user);
  return ok(res, { accessToken });
}
