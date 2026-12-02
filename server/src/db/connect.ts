import dns from 'node:dns';
import mongoose, { type ConnectOptions } from 'mongoose';

// Works with a local MongoDB (mongodb://localhost/...) and MongoDB Atlas (mongodb+srv://...).

export interface DbSettings { dbName?: string; maxPoolSize?: number; retries?: number; log?: (s: string) => void }

/** The URI with the password replaced, safe to print in logs. */
export function maskUri(uri: string): string {
  return uri.replace(/^(mongodb(?:\+srv)?:\/\/[^:/@]+):([^@]*)@/i, '$1:****@');
}

/** True for Atlas / SRV connection strings. */
export const isSrv = (uri: string) => /^mongodb\+srv:\/\//i.test(uri);

/** Database name in the URI path, if any (mongodb+srv://host/parda_studio?x=y → parda_studio). */
export function dbNameInUri(uri: string): string | null {
  const m = uri.match(/^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]*)/i);
  return m && m[1] ? decodeURIComponent(m[1]) : null;
}

/** Connection options tuned for Atlas (also fine locally). */
export function mongoOptions(uri: string, s: DbSettings = {}): ConnectOptions {
  return {
    // Atlas strings often have no database name; without one MongoDB would use "test".
    ...(dbNameInUri(uri) ? {} : { dbName: s.dbName || 'parda_studio' }),
    serverSelectionTimeoutMS: isSrv(uri) ? 15_000 : 5_000, // Atlas can take a few seconds to answer the first time
    maxPoolSize: s.maxPoolSize ?? 10, // the free M0 cluster allows 500 connections in total
    minPoolSize: 1, // one connection always open: Atlas counts connections as activity
    socketTimeoutMS: 45_000,
    retryWrites: true,
    appName: 'parda-studio-api',
  };
}

/** Plain-language reason for a failed connection, with the usual fix. */
export function connectionHint(err: unknown, uri: string): string {
  const msg = String((err as Error)?.message ?? err);
  const creds = uri.match(/^mongodb(?:\+srv)?:\/\/([^/]*)@/i)?.[1] ?? '';
  if (/@/.test(creds)) return 'The password seems to contain "@". Special characters in the password must be URL-encoded (@ → %40, # → %23, / → %2F), or pick a password with letters and numbers only.';
  if (/bad auth|authentication failed|auth failed/i.test(msg)) return 'Atlas rejected the username or password. Check the database user in Atlas → Database Access (not your Atlas login).';
  if (/querySrv (ECONNREFUSED|ETIMEOUT|ESERVFAIL)/i.test(msg)) return 'Your DNS server refused the Atlas SRV lookup (common with VPNs, ad-blockers or local DNS proxies). Set DNS_SERVERS=8.8.8.8,1.1.1.1 in server/.env, or use the non-SRV "mongodb://" string from Atlas.';
  if (/querySrv|ENOTFOUND|ENODATA|getaddrinfo/i.test(msg)) return 'The cluster address was not found. Copy the connection string again from Atlas → Connect → Drivers.';
  if (/whitelist|IP address|not allowed to access|Server selection timed out|ReplicaSetNoPrimary|timed out/i.test(msg)) {
    return isSrv(uri)
      ? 'Atlas did not answer. In Atlas → Network Access, allow 0.0.0.0/0 (Render has no fixed IP). Also check the cluster is not paused.'
      : 'MongoDB did not answer. Is it running? Locally: npm run db:up';
  }
  if (/ECONNREFUSED/i.test(msg)) return 'Nothing is listening at that address. Locally: npm run db:up';
  return 'Check MONGO_URI in server/.env (or the Render environment).';
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
let listening = false;

const PUBLIC_DNS = ['8.8.8.8', '1.1.1.1'];

/**
 * Atlas "mongodb+srv://" strings need a DNS SRV lookup. Some resolvers (VPNs, ad-blockers,
 * local DNS proxies on 127.0.0.1, some routers) refuse SRV queries, so Node fails with
 * "querySrv ECONNREFUSED" even though the cluster exists. DNS_SERVERS in the env always wins;
 * otherwise, if the SRV lookup fails at the resolver, switch Node to public DNS.
 */
export async function ensureSrvDns(uri: string, log: (s: string) => void): Promise<void> {
  const custom = process.env.DNS_SERVERS?.split(',').map((x) => x.trim()).filter(Boolean);
  if (custom?.length) { dns.setServers(custom); return; }
  if (!isSrv(uri)) return;
  const host = uri.match(/^mongodb\+srv:\/\/(?:[^@/]*@)?([^/?]+)/i)?.[1];
  if (!host) return;
  try {
    await dns.promises.resolveSrv(`_mongodb._tcp.${host}`);
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    if (code === 'ECONNREFUSED' || code === 'ETIMEOUT' || code === 'ESERVFAIL') {
      log(`DNS server ${dns.getServers().join(', ')} refused the SRV lookup (${code}); using public DNS ${PUBLIC_DNS.join(', ')}.`);
      dns.setServers(PUBLIC_DNS);
    }
  }
}

/** Connects, retrying with growing waits (Atlas can be slow to wake). Throws with a clear hint after the last try. */
export async function connectDb(uri: string, s: DbSettings = {}): Promise<void> {
  const log = s.log ?? ((m: string) => console.log(m));
  const retries = s.retries ?? 5;
  mongoose.set('strictQuery', true);
  if (!listening) {
    listening = true;
    mongoose.connection.on('disconnected', () => log('MongoDB disconnected, reconnecting…'));
    mongoose.connection.on('reconnected', () => log('MongoDB reconnected'));
    mongoose.connection.on('error', (e) => log(`MongoDB error: ${e.message}`));
  }
  await ensureSrvDns(uri, log);
  for (let attempt = 1; ; attempt++) {
    try {
      await mongoose.connect(uri, mongoOptions(uri, s));
      const c = mongoose.connection;
      log(`MongoDB connected: ${c.name} on ${isSrv(uri) ? 'Atlas' : c.host}`);
      return;
    } catch (err) {
      const hint = connectionHint(err, uri);
      if (attempt > retries) {
        throw new Error(`Could not connect to MongoDB at ${maskUri(uri)}\n  ${(err as Error).message}\n  Fix: ${hint}`);
      }
      const delay = Math.min(30_000, 2_000 * 2 ** (attempt - 1));
      log(`MongoDB connection failed (try ${attempt}/${retries + 1}): ${(err as Error).message}. ${hint} Retrying in ${delay / 1000}s…`);
      await mongoose.disconnect().catch(() => {});
      await wait(delay);
    }
  }
}

export async function disconnectDb(): Promise<void> {
  await mongoose.disconnect();
}
