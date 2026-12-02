// Keeps the free hosting awake. Runs in production only.
//
// Render (free web service): sleeps after 15 minutes with no INCOMING traffic, then takes about a minute to wake.
//   → Every few minutes the API calls its own public URL (and the website's /api route through Vercel).
//     Those requests leave the server and come back in through Render's router, so they count as incoming traffic.
//
// MongoDB Atlas (free cluster): paused after 30 days with no connections.
//   → The API keeps one connection open at all times and writes a small heartbeat document every few hours.
//
// Backups that also work when the API itself is down: .github/workflows/keep-alive.yml and an uptime monitor.
import mongoose from 'mongoose';
import { env, isProd, publicUrl } from '../config/env.js';

/** URLs the self-ping calls in turn: the API directly, then through the website (Vercel → Render). */
export function pingTargets(api = publicUrl, site = env.FRONTEND_URL ?? ''): string[] {
  const clean = (u: string) => u.replace(/\/$/, '');
  return [api, site].filter(Boolean).map((u) => `${clean(u)}/api/health`);
}

async function ping(url: string): Promise<boolean> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'parda-keep-alive' }, signal: AbortSignal.timeout(60_000) });
      if (res.ok) return true;
      console.warn(`Keep-alive: ${url} answered ${res.status}`);
    } catch (err) {
      console.warn(`Keep-alive: ${url} failed (${attempt}/2): ${(err as Error).message}`);
    }
    await new Promise((r) => setTimeout(r, 15_000));
  }
  return false;
}

/** Self-ping every KEEP_ALIVE_MINUTES (±1 min so it doesn't line up with other jobs). */
export function startKeepAlive(): (() => void) | null {
  const targets = pingTargets();
  if (!isProd || env.KEEP_ALIVE !== 'true' || !targets.length) return null;
  let i = 0, timer: NodeJS.Timeout | undefined, stopped = false;
  const next = () => {
    const jitter = (Math.random() * 2 - 1) * 60_000;
    timer = setTimeout(async () => {
      if (stopped) return;
      await ping(targets[i++ % targets.length]);
      next();
    }, Math.max(60_000, env.KEEP_ALIVE_MINUTES * 60_000 + jitter));
    timer.unref();
  };
  next();
  console.log(`Keep-alive: pinging ${targets.join(' and ')} every ~${env.KEEP_ALIVE_MINUTES} min`);
  return () => { stopped = true; clearTimeout(timer); };
}

/** Writes { _id: source, at } to the "heartbeats" collection, so Atlas sees real activity. */
export async function writeHeartbeat(source = 'api'): Promise<Date> {
  const at = new Date();
  await mongoose.connection.db!.collection<{ _id: string; at: Date; count?: number }>('heartbeats')
    .updateOne({ _id: source }, { $set: { at }, $inc: { count: 1 } }, { upsert: true });
  return at;
}

/** Heartbeat now and every DB_HEARTBEAT_HOURS. Atlas pauses free clusters after 30 days with no connections. */
export function startDbHeartbeat(): (() => void) | null {
  if (!isProd || env.KEEP_ALIVE !== 'true') return null;
  const beat = () => writeHeartbeat('api').catch((err) => console.warn(`DB heartbeat failed: ${(err as Error).message}`));
  void beat();
  const timer = setInterval(beat, env.DB_HEARTBEAT_HOURS * 3600_000);
  timer.unref();
  console.log(`DB heartbeat: every ${env.DB_HEARTBEAT_HOURS} h`);
  return () => clearInterval(timer);
}

/** Last heartbeat per source, for /api/health. */
export async function lastHeartbeats(): Promise<Record<string, string>> {
  const rows = await mongoose.connection.db!.collection<{ _id: string; at: Date }>('heartbeats').find({}).limit(10).toArray();
  return Object.fromEntries(rows.map((r) => [r._id, r.at.toISOString()]));
}
