import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { ok } from './lib/http.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { fabricsRouter } from './modules/fabrics/fabrics.routes.js';
import { quotesRouter } from './modules/quotes/quotes.routes.js';
import { visitsPublicRouter } from './modules/visits/visits.routes.js';
import { aiPublicRouter } from './modules/ai/ai.routes.js';
import { leadsRouter } from './modules/leads/leads.routes.js';
import { adminQuotesRouter } from './modules/quotes/admin-quotes.routes.js';
import { adminFabricsRouter, UPLOAD_ROOT } from './modules/fabrics/admin-fabrics.routes.js';
import { adminVisitsRouter } from './modules/visits/admin-visits.routes.js';
import { teamRouter } from './modules/team/team.routes.js';
import { ordersRouter } from './modules/orders/orders.routes.js';
import { statsRouter } from './modules/stats/stats.routes.js';
import { settingsRouter } from './modules/settings/settings.routes.js';
import { usersRouter } from './modules/users/users.routes.js';
import { errorHandler, notFound } from './middleware/error.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.use(cors({ origin: env.CORS_ORIGIN.split(','), credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  if (env.NODE_ENV !== 'test') app.use(morgan('dev'));

  app.get('/api/health', (_req, res) =>
    ok(res, { status: 'ok', db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected', time: new Date().toISOString() }),
  );
  app.use('/uploads', express.static(UPLOAD_ROOT, { maxAge: '7d', fallthrough: false }));
  app.use('/api/auth', authRouter);
  app.use('/api/fabrics', fabricsRouter);
  app.use('/api/quotes', quotesRouter);
  app.use('/api/visits', visitsPublicRouter);
  app.use('/api/ai', aiPublicRouter);
  app.use('/api/admin/leads', leadsRouter);
  app.use('/api/admin/quotes', adminQuotesRouter);
  app.use('/api/admin/fabrics', adminFabricsRouter);
  app.use('/api/admin/visits', adminVisitsRouter);
  app.use('/api/admin/team', teamRouter);
  app.use('/api/admin/orders', ordersRouter);
  app.use('/api/admin/settings', settingsRouter);
  app.use('/api/admin/users', usersRouter);
  app.use('/api/admin', statsRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
