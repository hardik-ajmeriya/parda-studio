import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { connectDb, disconnectDb } from '../db/connect.js';
import { User } from '../models/User.js';

// Creates the first owner account from .env. Safe to run more than once.
async function main() {
  const name = process.env.SEED_ADMIN_NAME || 'Shop Owner';
  const phone = process.env.SEED_ADMIN_PHONE;
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!phone || !password || password.length < 8) {
    throw new Error('Set SEED_ADMIN_PHONE and SEED_ADMIN_PASSWORD (8+ characters) in apps/api/.env');
  }
  await connectDb(env.MONGO_URI);
  const passwordHash = await bcrypt.hash(password, 12);
  const existing = await User.findOne({ phone });
  if (existing) {
    existing.set({ name, passwordHash, role: 'owner', isActive: true });
    await existing.save();
    console.log(`Updated owner ${phone}`);
  } else {
    await User.create({ name, phone, passwordHash, role: 'owner' });
    console.log(`Created owner ${phone}`);
  }
  // Sample fitter for the visits screens (made-up details).
  if (!(await User.exists({ phone: '+919800000098' }))) {
    await User.create({ name: 'Sample Fitter', phone: '+919800000098', passwordHash: await bcrypt.hash(password, 12), role: 'fitter' });
    console.log('Created sample fitter +919800000098');
  }
  await disconnectDb();
}

main().catch(async (err) => {
  console.error(err.message);
  await disconnectDb().catch(() => {});
  process.exit(1);
});
