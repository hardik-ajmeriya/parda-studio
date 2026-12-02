import 'dotenv/config';
import { env } from '../config/env.js';
import { connectDb, disconnectDb } from '../db/connect.js';
import { seedDemo } from '../demo/demoData.js';
import { Setting } from '../models/Setting.js';

// Wipes shop data and fills it with the demo story (made-up customers, quotes, visits, orders and stock).
// Your own owner account is kept. Run: npm run seed:demo
async function main() {
  await connectDb(env.MONGO_URI, { dbName: env.MONGO_DB_NAME, maxPoolSize: 2, retries: 2 });
  await seedDemo((s) => console.log(s));
  await Setting.updateOne({ key: 'demoResetAt' }, { value: new Date().toISOString() }, { upsert: true });
  console.log('Demo data ready. Demo logins: owner +919000000001, staff +919000000002, fitter +919000000003');
  await disconnectDb();
}
main().catch(async (err) => { console.error(err); await disconnectDb().catch(() => {}); process.exit(1); });
