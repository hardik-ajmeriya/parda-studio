import { Types } from 'mongoose';
import { AppError } from './http.js';

/** Turns a route param into an ObjectId, or answers 404 instead of a server error. */
export function toId(value: unknown, what = 'Item'): Types.ObjectId {
  const s = String(value ?? '');
  if (!Types.ObjectId.isValid(s) || String(new Types.ObjectId(s)) !== s.toLowerCase()) throw new AppError(404, 'NOT_FOUND', `${what} not found`);
  return new Types.ObjectId(s);
}
