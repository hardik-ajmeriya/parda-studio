import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../lib/http.js';
import { verifyAccessToken, type AccessPayload, type Role } from '../lib/tokens.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request { auth?: AccessPayload }
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization ?? '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw new AppError(401, 'UNAUTHORIZED', 'Login required');
  try {
    req.auth = verifyAccessToken(token);
  } catch {
    throw new AppError(401, 'TOKEN_INVALID', 'Session expired. Please log in again.');
  }
  next();
}

export const requireRole = (...roles: Role[]) => (req: Request, _res: Response, next: NextFunction): void => {
  if (!req.auth || !roles.includes(req.auth.role)) throw new AppError(403, 'FORBIDDEN', 'You do not have access to this');
  next();
};
