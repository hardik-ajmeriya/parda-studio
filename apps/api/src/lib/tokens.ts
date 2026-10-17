import jwt from 'jsonwebtoken';
import type { SignOptions } from 'jsonwebtoken';
import { env, isProd } from '../config/env.js';
import type { Response } from 'express';

export type Role = 'owner' | 'staff' | 'fitter';
export interface AccessPayload { sub: string; role: Role }
interface RefreshPayload { sub: string; v: number }

export const REFRESH_COOKIE = 'parda_rt';

export function signAccessToken(p: AccessPayload): string {
  return jwt.sign(p, env.JWT_ACCESS_SECRET, { expiresIn: env.ACCESS_TOKEN_TTL as SignOptions['expiresIn'] });
}

export function verifyAccessToken(token: string): AccessPayload {
  return jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessPayload;
}

export function signRefreshToken(p: RefreshPayload): string {
  return jwt.sign(p, env.JWT_REFRESH_SECRET, { expiresIn: `${env.REFRESH_TOKEN_DAYS}d` });
}

export function verifyRefreshToken(token: string): RefreshPayload {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as RefreshPayload;
}

export function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: env.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000,
  });
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE, { httpOnly: true, secure: isProd, sameSite: 'lax', path: '/api/auth' });
}
