import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGO_URI: z.string().trim().regex(/^mongodb(\+srv)?:\/\//, 'MONGO_URI must start with mongodb:// or mongodb+srv:// (Atlas)'),
  // Used when the connection string has no database name (common with Atlas strings)
  MONGO_DB_NAME: z.string().trim().regex(/^[\w-]{1,60}$/, 'Letters, numbers, - and _ only').default('parda_studio'),
  // Connections this API keeps open. The free Atlas M0 cluster allows 500 in total.
  MONGO_MAX_POOL: z.coerce.number().int().min(1).max(100).default(10),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_DAYS: z.coerce.number().int().positive().default(7),
  // How many proxies sit in front of the API (Render = 1; Vercel rewrite + Render = 2). Used for client IPs in rate limits.
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(1),
  // Public URL of this API. On Render, RENDER_EXTERNAL_URL is set for you.
  PUBLIC_URL: z.string().url().optional(),
  RENDER_EXTERNAL_URL: z.string().url().optional(),
  // Pings the API's own public URL so a free host never puts it to sleep (production only).
  KEEP_ALIVE: z.enum(['true', 'false']).default('true'),
  KEEP_ALIVE_MINUTES: z.coerce.number().min(1).max(14).default(10),
  // Website URL (Vercel). The self-ping also goes through it, so both routes stay warm.
  FRONTEND_URL: z.string().url().optional(),
  // Small write to the database every few hours so Atlas never sees an idle free cluster.
  DB_HEARTBEAT_HOURS: z.coerce.number().min(1).max(72).default(6),
  // Public demo: one-tap demo logins and sample data that resets itself.
  DEMO_MODE: z.enum(['true', 'false']).default('false'),
  DEMO_RESET_HOURS: z.coerce.number().min(1).max(168).default(6),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment variables:');
  for (const issue of parsed.error.issues) console.error(`  ${issue.path.join('.')}: ${issue.message}`);
  process.exit(1);
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';
export const isDemo = env.DEMO_MODE === 'true';
export const publicUrl = (env.PUBLIC_URL || env.RENDER_EXTERNAL_URL || '').replace(/\/$/, '');
