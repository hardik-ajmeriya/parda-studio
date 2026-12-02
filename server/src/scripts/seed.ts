import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { connectDb, disconnectDb } from '../db/connect.js';
import { User } from '../models/User.js';
import { Fabric } from '../models/Fabric.js';
import { Setting } from '../models/Setting.js';
import { DEFAULT_PRICING } from '../lib/pricing.js';
import { StockMove } from '../models/StockMove.js';

// Sample catalogue (made-up prices and stock). Upserted by slug, so re-running is safe.
const F = (name: string, category: string, quality: string, type: string, lightControl: string, price: number, colours: [string, string][], extra: Record<string, unknown> = {}) => ({
  name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), category, quality, type, lightControl,
  ...(category === 'blind' ? { pricePerSqFt: price } : { pricePerMetre: price }),
  widthCm: category === 'sheer' ? 280 : 140, stockMetres: 30, colours: colours.map(([n, hex]) => ({ name: n, hex })),
  images: [{ url: `/images/fabrics/${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`, kind: 'room' }],
  bestFor: ['living', 'bedroom'], isActive: true, ...extra,
});
const FABRICS = [
  F('Honey linen', 'curtain', 'standard', 'linen_look', 'filtering', 450, [['Honey', '#E2C27B'], ['Sand', '#D9CDB8'], ['Ivory', '#F1ECE2']], { stockMetres: 22 }),
  F('Sand slub', 'curtain', 'standard', 'linen_look', 'filtering', 420, [['Sand', '#D9CDB8'], ['Stone', '#A49C91']]),
  F('Stone weave', 'curtain', 'standard', 'plain', 'dimout', 440, [['Stone', '#A49C91'], ['Graphite', '#5B5B5F']]),
  F('Olive linen', 'curtain', 'premium', 'linen_look', 'filtering', 620, [['Olive', '#6F6B3E']], { stockMetres: 8 }),
  F('Denim weave', 'curtain', 'economy', 'plain', 'filtering', 280, [['Denim', '#5D7FA8'], ['Navy', '#2E3A55']]),
  F('Walnut plain', 'curtain', 'premium', 'plain', 'dimout', 650, [['Walnut', '#5B3A29']], { stockMetres: 0 }),
  F('Teal plain', 'curtain', 'economy', 'plain', 'filtering', 300, [['Teal', '#2F8A9C']]),
  F('Rose blackout', 'curtain', 'standard', 'blackout', 'blackout', 520, [['Rose', '#D98C9A'], ['Denim', '#5D7FA8'], ['Rust', '#C7653F']], { stockMetres: 12 }),
  F('Graphite dim-out', 'curtain', 'premium', 'dimout', 'dimout', 680, [['Graphite', '#5B5B5F']]),
  F('Ivory sheer', 'sheer', 'standard', 'sheer', 'sheer', 300, [['Ivory', '#F1ECE2']], { stockMetres: 64 }),
  F('Mist sheer', 'sheer', 'standard', 'sheer', 'sheer', 320, [['Mist', '#C9C9CC']]),
  F('Sky sheer', 'sheer', 'economy', 'sheer', 'sheer', 240, [['Sky', '#A9C4DE']]),
  F('Grey roller blind', 'blind', 'standard', 'plain', 'dimout', 85, [['Grey', '#8E8E93'], ['White', '#F5F5F7']]),
];

// Creates the first owner account from .env. Safe to run more than once.
async function main() {
  const name = process.env.SEED_ADMIN_NAME || 'Shop Owner';
  const phone = process.env.SEED_ADMIN_PHONE;
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!phone || !password || password.length < 8) {
    throw new Error('Set SEED_ADMIN_PHONE and SEED_ADMIN_PASSWORD (8+ characters) in server/.env');
  }
  await connectDb(env.MONGO_URI, { dbName: env.MONGO_DB_NAME, maxPoolSize: 2, retries: 2 });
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
  for (const f of FABRICS) {
    // Stock is only set the first time; after that the shop's own numbers win.
    const { stockMetres, ...rest } = f;
    const r = await Fabric.findOneAndUpdate({ slug: f.slug }, { $set: rest, $setOnInsert: { stockMetres } }, { upsert: true, returnDocument: 'after' });
    if (!(await StockMove.exists({ fabricId: r._id }))) await StockMove.create({ fabricId: r._id, change: r.stockMetres ?? 0, balanceAfter: r.stockMetres ?? 0, reason: 'opening', note: 'Seed' });
  }
  console.log(`Fabrics: ${FABRICS.length} sample fabrics ready`);
  if (!(await Setting.exists({ key: 'pricing' }))) {
    await Setting.create({ key: 'pricing', value: DEFAULT_PRICING });
    console.log('Pricing: sample rules created (edit them in Settings later)');
  }
  const ids = await Fabric.find({ slug: { $in: ['honey-linen', 'stone-weave', 'ivory-sheer'] } }).select('slug').lean();
  console.log('IDs for Bruno (also saved automatically by "List fabrics"):', Object.fromEntries(ids.map((f) => [f.slug, String(f._id)])));
  await disconnectDb();
}

main().catch(async (err) => {
  console.error(err.message);
  await disconnectDb().catch(() => {});
  process.exit(1);
});
