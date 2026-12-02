// Render's free plan puts a web service to sleep after 15 minutes without incoming traffic.
// This pings the service's own public URL every few minutes. The request leaves the server and comes
// back in through Render's router, so it counts as traffic and the service never goes to sleep.
// Backup for when the server is already asleep: .github/workflows/keep-alive.yml (or UptimeRobot).
import { env, isProd, publicUrl } from '../config/env.js';

export function startKeepAlive(): (() => void) | null {
  if (!isProd || env.KEEP_ALIVE !== 'true' || !publicUrl) return null;
  const url = `${publicUrl}/api/health`;
  const ping = async () => {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'parda-keep-alive' }, signal: AbortSignal.timeout(20_000) });
      if (!res.ok) console.warn(`Keep-alive: ${url} answered ${res.status}`);
    } catch (err) {
      console.warn(`Keep-alive: ${url} failed: ${(err as Error).message}`);
    }
  };
  const timer = setInterval(ping, env.KEEP_ALIVE_MINUTES * 60_000);
  timer.unref();
  console.log(`Keep-alive: pinging ${url} every ${env.KEEP_ALIVE_MINUTES} min`);
  return () => clearInterval(timer);
}
