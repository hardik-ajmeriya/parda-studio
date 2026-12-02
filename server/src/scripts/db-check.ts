import 'dotenv/config';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDb, disconnectDb, isSrv, maskUri } from '../db/connect.js';

// Checks the MONGO_URI in .env: connects, pings, and lists what is in the database.
// Run: npm run db:check
async function main() {
  console.log(`Connecting to ${maskUri(env.MONGO_URI)} (${isSrv(env.MONGO_URI) ? 'Atlas / SRV' : 'standard'})`);
  const t = Date.now();
  await connectDb(env.MONGO_URI, { dbName: env.MONGO_DB_NAME, maxPoolSize: 2, retries: 1 });
  const db = mongoose.connection.db!;
  const p = Date.now();
  await db.admin().ping();
  const info = await db.admin().command({ buildInfo: 1 }).catch(() => null);
  const cols = await db.listCollections().toArray();
  const counts = await Promise.all(cols.map(async (c) => [c.name, await db.collection(c.name).estimatedDocumentCount()] as const));
  console.log(`Connected in ${p - t} ms, ping ${Date.now() - p} ms`);
  console.log(`Database: ${db.databaseName}${info?.version ? ` · MongoDB ${info.version}` : ''}`);
  if (!counts.length) console.log('The database is empty. Run: npm run seed:demo (or npm run seed)');
  for (const [name, n] of counts.sort()) console.log(`  ${name.padEnd(22)} ${n}`);
  await disconnectDb();
}
main().catch(async (err) => { console.error(err.message); await disconnectDb().catch(() => {}); process.exit(1); });
