import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../lib/http.js';
import { isProd } from '../config/env.js';

export function notFound(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(404, 'NOT_FOUND', `No route for ${req.method} ${req.path}`));
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(err.status).json({ success: false, error: { code: err.code, message: err.message, fields: err.fields } });
    return;
  }
  if (err && typeof err === 'object' && (err as { name?: string }).name === 'MulterError') {
    const code = (err as { code?: string }).code;
    const message = code === 'LIMIT_FILE_SIZE' ? 'File is too big (max 5 MB for photos, 1 MB for CSV)' : code === 'LIMIT_FILE_COUNT' ? 'Too many files' : 'Upload failed';
    res.status(400).json({ success: false, error: { code: 'BAD_FILE', message } });
    return;
  }
  if (err && typeof err === 'object' && (err as { status?: number }).status === 404 && (err as { expose?: boolean }).expose) {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'File not found' } });
    return;
  }
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ success: false, error: { code: 'BAD_JSON', message: 'Request body is not valid JSON' } });
    return;
  }
  // Other client mistakes from Express itself (body too large, wrong encoding…): answer 4xx, not 500
  const e = err as { status?: number; expose?: boolean; type?: string };
  if (e && typeof e.status === 'number' && e.status >= 400 && e.status < 500 && e.expose) {
    const tooBig = e.status === 413;
    res.status(e.status).json({ success: false, error: { code: tooBig ? 'TOO_LARGE' : 'BAD_REQUEST', message: tooBig ? 'Request is too large' : 'Bad request' } });
    return;
  }
  console.error(err);
  res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: isProd ? 'Something went wrong' : String(err) } });
}
