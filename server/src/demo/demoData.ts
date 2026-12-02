// Sample data for the public demo. Every name, phone number and amount here is made up.
// Dates are relative to today, so the calendar, late orders and "this week" always look current.
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose, { Types } from 'mongoose';
import { User } from '../models/User.js';
import { Fabric } from '../models/Fabric.js';
import { Setting } from '../models/Setting.js';
import { Lead } from '../models/Lead.js';
import { Quote } from '../models/Quote.js';
import { Order } from '../models/Order.js';
import { Visit } from '../models/Visit.js';
import { ChatSession } from '../models/ChatSession.js';
import { StockMove } from '../models/StockMove.js';
import { nextNumber } from '../models/Counter.js';
import { DEFAULT_SHOP } from '../models/ShopSettings.js';
import { DEFAULT_PRICING, priceWindow, quoteTotals, type Hardware, type Lining, type Product, type Style } from '../lib/pricing.js';
import { todayIST } from '../lib/time.js';
import { deleteAllFiles } from '../lib/files.js';
import { templateDescription } from '../modules/fabrics/fabric-text.js';
import { metresPerFabric, moveStock } from '../modules/stock/stock.service.js';

// ---------- Demo team (one-tap logins on the admin login page) ----------
export const DEMO_USERS = [
  { key: 'owner', name: 'Neha Shah', phone: '+919000000001', role: 'owner' },
  { key: 'staff', name: 'Priya Mehta', phone: '+919000000002', role: 'staff' },
  { key: 'fitter', name: 'Imran Sheikh', phone: '+919000000003', role: 'fitter' },
  { key: 'fitter2', name: 'Mahesh Chauhan', phone: '+919000000004', role: 'fitter' },
] as const;
export type DemoRole = 'owner' | 'staff' | 'fitter';
export const demoPhone = (role: DemoRole) => DEMO_USERS.find((u) => u.key === role)!.phone;
export const isDemoPhone = (phone?: string | null) => DEMO_USERS.some((u) => u.phone === phone);

// ---------- Time helpers (shop time = India) ----------
const IST = 5.5 * 3600e3;
/** A moment `days` ago at `hour`:`min` shop time. */
const at = (days: number, hour = 11, min = 0) => new Date(Date.parse(`${day(-days)}T00:00:00Z`) - IST + (hour * 60 + min) * 60e3);
/** YYYY-MM-DD, `offset` days from today (shop time). */
const day = (offset: number) => new Date(Date.parse(`${todayIST()}T00:00:00Z`) + offset * 864e5).toISOString().slice(0, 10);
const backdate = (model: mongoose.Model<never>, id: unknown, createdAt: Date, extra: Record<string, unknown> = {}) =>
  model.collection.updateOne({ _id: id as Types.ObjectId }, { $set: { createdAt, updatedAt: createdAt, ...extra } });

// ---------- Catalogue ----------
const F = (name: string, category: string, quality: string, type: string, lightControl: string, price: number, stock: number,
  colours: [string, string][], extra: Record<string, unknown> = {}) => ({
  name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, ''), category, quality, type, lightControl,
  ...(category === 'blind' ? { pricePerSqFt: price } : { pricePerMetre: price }),
  widthCm: category === 'sheer' ? 280 : 140, stock, colours: colours.map(([n, hex]) => ({ name: n, hex })),
  bestFor: ['living rooms', 'bedrooms'], composition: '100% polyester', care: 'Dry clean or gentle machine wash, cool iron', ...extra,
});
const CATALOGUE = [
  F('Honey linen', 'curtain', 'standard', 'linen_look', 'filtering', 450, 48, [['Honey', '#E2C27B'], ['Sand', '#D9CDB8'], ['Ivory', '#F1ECE2']], { composition: 'Poly-linen blend', bestFor: ['living rooms', 'dining rooms'] }),
  F('Sand slub', 'curtain', 'standard', 'linen_look', 'filtering', 420, 40, [['Sand', '#D9CDB8'], ['Stone', '#A49C91']]),
  F('Stone weave', 'curtain', 'standard', 'plain', 'dimout', 440, 52, [['Stone', '#A49C91'], ['Graphite', '#5B5B5F']], { bestFor: ['bedrooms', 'study rooms'] }),
  F('Olive linen', 'curtain', 'premium', 'linen_look', 'filtering', 620, 22, [['Olive', '#6F6B3E']], { composition: 'Linen blend' }),
  F('Denim weave', 'curtain', 'economy', 'plain', 'filtering', 280, 55, [['Denim', '#5D7FA8'], ['Navy', '#2E3A55']], { bestFor: ['kids rooms', 'bedrooms'] }),
  F('Walnut plain', 'curtain', 'premium', 'plain', 'dimout', 650, 0, [['Walnut', '#5B3A29']]),
  F('Teal plain', 'curtain', 'economy', 'plain', 'filtering', 300, 27, [['Teal', '#2F8A9C']], { bestFor: ['kids rooms', 'living rooms'] }),
  F('Rose blackout', 'curtain', 'standard', 'blackout', 'blackout', 520, 30, [['Rose', '#D98C9A'], ['Denim', '#5D7FA8'], ['Rust', '#C7653F']], { bestFor: ['bedrooms', 'kids rooms'], composition: 'Triple-weave polyester' }),
  F('Graphite dim-out', 'curtain', 'premium', 'dimout', 'dimout', 680, 19, [['Graphite', '#5B5B5F']], { bestFor: ['bedrooms', 'home theatres'] }),
  F('Cream jacquard', 'curtain', 'premium', 'pattern', 'filtering', 720, 48, [['Ivory', '#F1ECE2'], ['Honey', '#E2C27B']], { composition: 'Jacquard woven polyester', bestFor: ['living rooms', 'dining rooms'] }),
  F('Rust velvet', 'curtain', 'premium', 'dimout', 'dimout', 790, 40, [['Rust', '#C7653F'], ['Walnut', '#5B3A29']], { composition: 'Soft velvet', care: 'Dry clean only' }),
  F('Charcoal herringbone', 'curtain', 'standard', 'pattern', 'dimout', 490, 33, [['Graphite', '#5B5B5F']], { bestFor: ['study rooms', 'bedrooms'] }),
  F('Ivory sheer', 'sheer', 'standard', 'sheer', 'sheer', 300, 90, [['Ivory', '#F1ECE2']], { composition: 'Voile' }),
  F('Mist sheer', 'sheer', 'standard', 'sheer', 'sheer', 320, 42, [['Mist', '#C9C9CC']], { composition: 'Voile' }),
  F('Sky sheer', 'sheer', 'economy', 'sheer', 'sheer', 240, 36, [['Sky', '#A9C4DE']], { composition: 'Voile' }),
  F('Blackout lining', 'lining', 'standard', 'blackout', 'blackout', 240, 120, [['White', '#F5F5F7']], { bestFor: ['bedrooms'] }),
  F('Grey roller blind', 'blind', 'standard', 'plain', 'dimout', 85, 0, [['Grey', '#8E8E93'], ['White', '#F5F5F7']], { bestFor: ['offices', 'kitchens'] }),
  F('White zebra blind', 'blind', 'premium', 'pattern', 'filtering', 140, 0, [['White', '#F5F5F7']], { bestFor: ['offices', 'living rooms'] }),
];

// ---------- Customers (made up) ----------
type Lang = 'en' | 'gu' | 'hi';
const C = (name: string, n: number, area: string, language: Lang = 'en') => ({ name, phone: `+91900001${String(n).padStart(4, '0')}`, area, city: 'Rajkot', language });

interface WinSpec { room: string; product: Product; fabric: string; sheer?: string; style?: Style; lining?: Lining; hardware?: Hardware; w: number; h: number; measured?: [number, number] }
const W = (room: string, product: Product, fabric: string, w: number, h: number, o: Partial<WinSpec> = {}): WinSpec => ({ room, product, fabric, w, h, ...o });

interface Story {
  customer: ReturnType<typeof C>; source: 'website' | 'ai_chat' | 'whatsapp' | 'walk_in' | 'call'; daysAgo: number; hour?: number;
  leadStatus: 'new' | 'called' | 'visit_booked' | 'quote_sent' | 'won' | 'lost'; need?: string; notes?: string;
  windows?: WinSpec[]; quoteStatus?: 'submitted' | 'draft' | 'sent' | 'accepted'; discount?: number; wantsVisit?: boolean;
  chat?: [string, string][]; summary?: { text: string; chance: string; nextStep: string };
  order?: { stage: 'advance_paid' | 'stitching' | 'ready_to_fit' | 'fitted' | 'closed' | 'cancelled'; daysAgo: number; due: number; advancePct?: number; paidAll?: boolean; fittedDaysAgo?: number; reviewAsked?: boolean };
}

const STORIES: Story[] = [
  // Finished orders (sales history, stats)
  { customer: C('Anjali Desai', 1, 'Kalawad Road', 'gu'), source: 'website', daysAgo: 44, leadStatus: 'won', quoteStatus: 'accepted',
    windows: [W('Living room', 'curtain_sheer', 'honey-linen', 240, 260, { sheer: 'ivory-sheer', lining: 'dimout', measured: [246, 262] }), W('Bedroom', 'curtain', 'rose-blackout', 180, 240, { style: 'ripple_fold' }), W('Kids room', 'curtain', 'teal-plain', 150, 210, { style: 'eyelet', hardware: 'rod' })],
    order: { stage: 'closed', daysAgo: 38, due: -31, paidAll: true, fittedDaysAgo: 31, reviewAsked: true } },
  { customer: C('Rohan Vyas', 2, 'University Road'), source: 'ai_chat', daysAgo: 30, leadStatus: 'won', quoteStatus: 'accepted', discount: 1000,
    windows: [W('Living room', 'curtain', 'cream-jacquard', 300, 270, { lining: 'standard' }), W('Dining', 'curtain', 'cream-jacquard', 180, 240, { lining: 'standard' })],
    order: { stage: 'closed', daysAgo: 25, due: -18, paidAll: true, fittedDaysAgo: 18, reviewAsked: true } },
  { customer: C('Kavita Joshi', 3, 'Raiya Road', 'hi'), source: 'whatsapp', daysAgo: 21, leadStatus: 'won', quoteStatus: 'accepted',
    windows: [W('Bedroom', 'curtain', 'graphite-dim-out', 210, 250, { style: 'ripple_fold', lining: 'blackout', measured: [214, 252] }), W('Study', 'curtain', 'charcoal-herringbone', 150, 200)],
    order: { stage: 'fitted', daysAgo: 14, due: -3, fittedDaysAgo: 3 } },
  // Orders in progress
  { customer: C('Sanjay Trivedi', 4, 'Yagnik Road'), source: 'website', daysAgo: 16, leadStatus: 'won', quoteStatus: 'accepted',
    windows: [W('Living room', 'curtain_sheer', 'olive-linen', 270, 260, { sheer: 'mist-sheer', lining: 'dimout' }), W('Bedroom', 'curtain', 'stone-weave', 200, 240, { lining: 'blackout' })],
    order: { stage: 'ready_to_fit', daysAgo: 10, due: 1 } },
  { customer: C('Meena Parmar', 5, 'Mavdi', 'gu'), source: 'walk_in', daysAgo: 14, leadStatus: 'won', quoteStatus: 'accepted',
    windows: [W('Living room', 'curtain', 'rust-velvet', 260, 270, { style: 'ripple_fold', lining: 'dimout' }), W('Bedroom', 'curtain', 'rose-blackout', 180, 240), W('Guest room', 'curtain', 'sand-slub', 150, 210)],
    order: { stage: 'stitching', daysAgo: 9, due: -1 } },
  { customer: C('Dev Kothari', 6, '150 Feet Ring Road'), source: 'ai_chat', daysAgo: 11, leadStatus: 'won', quoteStatus: 'accepted',
    windows: [W('Living room', 'curtain_sheer', 'sand-slub', 220, 250, { sheer: 'ivory-sheer' }), W('Office', 'blinds', 'grey-roller-blind', 120, 150)],
    order: { stage: 'stitching', daysAgo: 6, due: 3 } },
  { customer: C('Pooja Rana', 7, 'Indira Circle', 'hi'), source: 'website', daysAgo: 6, leadStatus: 'won', quoteStatus: 'accepted',
    windows: [W('Bedroom', 'curtain', 'denim-weave', 180, 230, { lining: 'blackout' }), W('Kids room', 'curtain', 'teal-plain', 140, 200, { style: 'eyelet', hardware: 'rod' })],
    order: { stage: 'advance_paid', daysAgo: 2, due: 8 } },
  { customer: C('Harsh Patel', 8, 'Kotecha Chowk', 'gu'), source: 'call', daysAgo: 4, leadStatus: 'won', quoteStatus: 'accepted', discount: 500,
    windows: [W('Living room', 'curtain_sheer', 'honey-linen', 300, 270, { sheer: 'ivory-sheer', style: 'ripple_fold', lining: 'dimout' })],
    order: { stage: 'advance_paid', daysAgo: 0, due: 10 } },
  { customer: C('Nikhil Bhatt', 9, 'Gondal Road'), source: 'website', daysAgo: 12, leadStatus: 'lost', quoteStatus: 'accepted', notes: 'Cancelled: moving to a new flat next month. Call again in January.',
    windows: [W('Bedroom', 'curtain', 'stone-weave', 200, 240)],
    order: { stage: 'cancelled', daysAgo: 8, due: 6 } },

  // Open leads
  { customer: C('Riya Shah', 10, 'Kalawad Road', 'gu'), source: 'website', daysAgo: 0, hour: 9, leadStatus: 'new', quoteStatus: 'submitted', wantsVisit: true,
    windows: [W('Living room', 'curtain_sheer', 'honey-linen', 240, 260, { sheer: 'ivory-sheer', lining: 'dimout' }), W('Bedroom', 'curtain', 'stone-weave', 180, 240, { style: 'ripple_fold', lining: 'blackout' })],
    summary: { text: 'Riya wants a curtain with a sheer for her living room and a blackout curtain for the bedroom. She picked Honey linen with Ivory sheer and asked for a measurement visit.', chance: 'high', nextStep: 'Call today and book the measurement visit for this weekend.' } },
  { customer: C('Arjun Mehta', 11, 'University Road'), source: 'ai_chat', daysAgo: 0, hour: 7, leadStatus: 'new', quoteStatus: 'submitted',
    windows: [W('Bedroom', 'curtain', 'rose-blackout', 200, 240, { lining: 'blackout' }), W('Bedroom 2', 'curtain', 'rose-blackout', 150, 240, { lining: 'blackout' })],
    chat: [['user', 'My bedroom gets very hot after 3 pm and the light wakes my baby.'], ['assistant', 'A blackout fabric keeps the room dark and cooler. Rose blackout or Graphite dim-out would suit a bedroom.'], ['user', 'Rose looks nice. How much for two windows?'], ['assistant', 'I have added Rose blackout to both windows in the studio, so you can see the price now. Shall I ask the shop to measure?']] },
  { customer: C('Fatima Khan', 12, 'Jamnagar Road', 'hi'), source: 'whatsapp', daysAgo: 1, hour: 18, leadStatus: 'new', need: 'Blinds for 3 office windows, wants samples first' },
  { customer: C('Vikram Solanki', 13, 'Morbi Road'), source: 'website', daysAgo: 2, leadStatus: 'called', quoteStatus: 'submitted', notes: 'Called. Wants to compare Olive linen and Sand slub in person. Will visit the shop on Saturday.',
    windows: [W('Living room', 'curtain', 'olive-linen', 280, 260, { lining: 'standard' })] },
  { customer: C('Sneha Pandya', 14, 'Raiya Road', 'gu'), source: 'website', daysAgo: 3, leadStatus: 'visit_booked', quoteStatus: 'submitted', wantsVisit: true,
    windows: [W('Living room', 'curtain_sheer', 'cream-jacquard', 260, 270, { sheer: 'mist-sheer', lining: 'dimout' }), W('Pooja room', 'sheer', 'ivory-sheer', 120, 180)] },
  { customer: C('Kunal Raval', 15, 'Yagnik Road'), source: 'ai_chat', daysAgo: 2, leadStatus: 'visit_booked', quoteStatus: 'submitted', wantsVisit: true,
    windows: [W('Bedroom', 'curtain', 'graphite-dim-out', 220, 250, { lining: 'blackout' })],
    chat: [['user', 'Which fabric is best for a home theatre room?'], ['assistant', 'Graphite dim-out with a blackout lining blocks almost all light. Ripple fold looks clean on a wall-to-wall track.']] },
  { customer: C('Hetal Gohil', 16, 'Amin Marg', 'gu'), source: 'walk_in', daysAgo: 5, leadStatus: 'visit_booked', quoteStatus: 'draft', notes: 'Measured yesterday. Wants a 5% discount for 4 windows.', discount: 0,
    windows: [W('Living room', 'curtain', 'sand-slub', 250, 260, { measured: [258, 263], lining: 'dimout' }), W('Bedroom', 'curtain', 'rose-blackout', 180, 240, { measured: [184, 241] }), W('Kids room', 'curtain', 'denim-weave', 150, 210, { measured: [152, 212], style: 'eyelet', hardware: 'rod' }), W('Kitchen', 'blinds', 'white-zebra-blind', 90, 120, { measured: [92, 118] })] },
  { customer: C('Amit Kapadia', 17, 'Kalawad Road'), source: 'website', daysAgo: 7, leadStatus: 'quote_sent', quoteStatus: 'sent', discount: 750,
    windows: [W('Living room', 'curtain_sheer', 'honey-linen', 230, 260, { sheer: 'sky-sheer', measured: [234, 262] }), W('Bedroom', 'curtain', 'stone-weave', 170, 240, { measured: [172, 240] })],
    summary: { text: 'Final quote sent 3 days ago after the visit. Amit liked Honey linen but asked whether the sheer can be lighter.', chance: 'medium', nextStep: 'Follow up on WhatsApp and offer Ivory sheer as a lighter option.' } },
  { customer: C('Divya Thakkar', 18, 'Mavdi', 'gu'), source: 'call', daysAgo: 9, leadStatus: 'quote_sent', quoteStatus: 'sent',
    windows: [W('Office', 'blinds', 'grey-roller-blind', 150, 160, { measured: [152, 160] }), W('Office 2', 'blinds', 'grey-roller-blind', 150, 160, { measured: [151, 161] })] },
  { customer: C('Manish Dave', 19, 'Gondal Road'), source: 'website', daysAgo: 18, leadStatus: 'lost', quoteStatus: 'sent', notes: 'Went with a cheaper option.',
    windows: [W('Living room', 'curtain', 'walnut-plain', 240, 260)] },
];

/** Wipes the demo data and creates it again. Keeps users who are not demo users (e.g. the real owner). */
export async function seedDemo(log: (s: string) => void = () => {}): Promise<void> {
  const db = mongoose.connection.db!;
  for (const m of [Lead, Quote, Order, Visit, ChatSession, StockMove, Fabric]) await (m as unknown as mongoose.Model<unknown>).deleteMany({});
  await db.collection('counters').deleteMany({});
  await deleteAllFiles();
  await Setting.updateOne({ key: 'pricing' }, { value: DEFAULT_PRICING }, { upsert: true });
  await Setting.updateOne({ key: 'shop' }, { value: DEFAULT_SHOP }, { upsert: true });

  // Team
  await User.deleteMany({ phone: { $in: DEMO_USERS.map((u) => u.phone) } });
  const hash = await bcrypt.hash(process.env.DEMO_PASSWORD || crypto.randomBytes(12).toString('hex'), 10);
  const users = Object.fromEntries(await Promise.all(DEMO_USERS.map(async (u, i) =>
    [u.key, await User.create({ name: u.name, phone: u.phone, role: u.role, passwordHash: hash, lastLoginAt: at(i, 10) })]))) as Record<string, InstanceType<typeof User>>;
  const owner = String(users.owner._id), staff = String(users.staff._id);
  const fitters = [users.fitter._id, users.fitter2._id];

  // Fabrics with opening stock 40 days ago
  const fabric: Record<string, InstanceType<typeof Fabric>> = {};
  for (const { stock, ...f } of CATALOGUE) {
    const doc = await Fabric.create({ ...f, stockMetres: 0, lowStockAt: 10, description: templateDescription(f), images: [] } as never) as unknown as InstanceType<typeof Fabric>;
    fabric[f.slug] = doc;
    if (f.category === 'blind') continue;
    const opening = Math.max(0, stock - (f.slug === 'honey-linen' ? 30 : 0));
    if (opening) {
      const m = await moveStock(doc._id, opening, 'opening', { note: 'Stock count when the shop started using Parda Studio', by: owner });
      if (m) await StockMove.collection.updateOne({ fabricId: doc._id, reason: 'opening' }, { $set: { createdAt: at(40, 10) } });
    } else {
      await StockMove.create({ fabricId: doc._id, change: 0, balanceAfter: 0, reason: 'opening', note: 'Out of stock, reorder placed', by: owner });
    }
  }
  await moveStock(fabric['honey-linen']._id, 30, 'restock', { note: 'Supplier bill 2231', by: staff });
  await StockMove.collection.updateOne({ fabricId: fabric['honey-linen']._id, reason: 'restock' }, { $set: { createdAt: at(10, 16) } });
  log(`Fabrics: ${CATALOGUE.length}`);

  const rules = DEFAULT_PRICING;
  const build = (ws: WinSpec[]) => ws.map((w) => {
    const f = fabric[w.fabric], s = w.sheer ? fabric[w.sheer] : null;
    const win = { room: w.room, product: w.product, style: w.style ?? 'pinch_pleat', lining: w.product === 'blinds' ? 'none' as Lining : w.lining ?? 'none', hardware: w.hardware ?? 'track',
      widthCm: w.w, heightCm: w.h, measured: w.measured ? { widthCm: w.measured[0], heightCm: w.measured[1] } : undefined };
    const p = priceWindow(win, f, s, rules);
    return { ...win, fabricId: f._id, sheerFabricId: s?._id, colour: f.colours?.[0]?.name, lines: p.lines, total: p.total };
  });

  // Stories in date order so quote and order numbers rise with time
  const stories = [...STORIES].sort((a, b) => b.daysAgo - a.daysAgo || (a.hour ?? 11) - (b.hour ?? 11));
  const orderStories: { story: Story; quote: InstanceType<typeof Quote>; lead: InstanceType<typeof Lead> }[] = [];
  for (const s of stories) {
    const created = at(s.daysAgo, s.hour ?? 11, 15);
    const windows = s.windows ? build(s.windows) : [];
    const need = s.need ?? `${windows.length} window${windows.length > 1 ? 's' : ''} · ${[...new Set(windows.map((w) => w.product.replace('_', ' + ')))].join(', ')}`;
    const lead = await Lead.create({ customer: s.customer, source: s.source, status: s.leadStatus, need, notes: s.notes,
      aiSummary: s.summary ? { ...s.summary, estimate: undefined, generatedAt: created } : undefined });
    if (s.chat) {
      const chat = await ChatSession.create({ language: s.customer.language, leadId: lead._id, context: { room: s.windows?.[0]?.room },
        messages: s.chat.map(([role, text], i) => ({ role, text, at: new Date(created.getTime() - (s.chat!.length - i) * 60e3) })) });
      lead.chatSessionId = chat._id;
    }
    if (windows.length) {
      const discount = s.discount ? { type: 'flat' as const, value: s.discount } : { type: 'flat' as const, value: 0 };
      const t = quoteTotals(windows.map((w) => w.total), discount, rules.gstPercent);
      const quote = await Quote.create({
        number: await nextNumber('quote', 'QT'), publicToken: crypto.randomBytes(18).toString('base64url'),
        customer: s.customer, source: s.source, leadId: lead._id, windows, discount, ...t, gstPercent: rules.gstPercent,
        advancePercent: 50, wantsVisit: !!s.wantsVisit, status: s.quoteStatus ?? 'submitted',
        validUntil: new Date(created.getTime() + 15 * 864e5), sentAt: ['sent', 'accepted'].includes(s.quoteStatus ?? '') ? new Date(created.getTime() + 2 * 864e5) : undefined,
        notes: s.quoteStatus === 'sent' ? 'Price includes stitching, track and fitting.' : undefined,
      });
      await backdate(Quote as never, quote._id, created);
      lead.quoteId = quote._id;
      if (s.order) orderStories.push({ story: s, quote, lead });
    }
    await lead.save();
    await backdate(Lead as never, lead._id, created);
  }
  log(`Leads: ${stories.length}`);

  // Orders, payments, stock taken out
  const orders: Record<string, InstanceType<typeof Order>> = {};
  for (const { story: s, quote, lead } of orderStories) {
    const o = s.order!;
    const total = quote.total ?? 0;
    const created = at(o.daysAgo, 13);
    const advance = Math.round((total * (o.advancePct ?? 50)) / 100 / 100) * 100;
    const methods = ['upi', 'cash', 'bank', 'card'] as const;
    const pay = (amount: number, d: number, m: (typeof methods)[number], ref?: string) => ({ amount, method: m, reference: ref, at: at(d, 13), by: staff });
    const payments = [pay(advance, o.daysAgo, methods[s.customer.name.length % 2], 'UPI 4' + String(total).slice(0, 5))];
    const timeline: { stage: string; note?: string; at: Date; by: string }[] = [{ stage: 'advance_paid', note: `Advance ₹${advance} by ${payments[0].method}`, at: created, by: staff }];
    const steps: [string, number, string][] = [];
    const reached = ['advance_paid', 'stitching', 'ready_to_fit', 'fitted', 'closed'].indexOf(o.stage);
    if (reached >= 1) steps.push(['stitching', o.daysAgo - 1, 'Cut and sent to the tailor']);
    if (reached >= 2) steps.push(['ready_to_fit', Math.max(o.fittedDaysAgo ?? 0, o.daysAgo - 6) + (o.fittedDaysAgo ? 1 : 0), 'Stitched and checked']);
    if (reached >= 3) steps.push(['fitted', o.fittedDaysAgo ?? 0, 'Fitted. Customer happy with the fall.']);
    for (const [stage, d, note] of steps) timeline.push({ stage, note, at: at(d, 17), by: owner });
    if (o.paidAll || o.stage === 'closed') {
      payments.push(pay(total - advance, o.fittedDaysAgo ?? 0, 'upi', 'UPI final'));
      timeline.push({ stage: reached >= 3 ? 'fitted' : o.stage, note: `Payment ₹${total - advance} by upi`, at: at(o.fittedDaysAgo ?? 0, 18), by: staff });
    }
    if (o.stage === 'closed') timeline.push({ stage: 'closed', note: 'All paid', at: at(o.fittedDaysAgo ?? 0, 19), by: owner });
    const paid = payments.reduce((n, p) => n + p.amount, 0);
    const order = await Order.create({
      number: await nextNumber('order', 'OR'), quoteId: quote._id, leadId: lead._id, customer: quote.customer, windowsCount: quote.windows.length,
      stage: o.stage === 'cancelled' ? 'advance_paid' : o.stage, dueDate: day(o.due), total, payments, paid, balance: total - paid, timeline,
      fittedAt: o.fittedDaysAgo !== undefined ? at(o.fittedDaysAgo, 17) : undefined, reviewAskedAt: o.reviewAsked ? at((o.fittedDaysAgo ?? 1) - 1, 12) : undefined,
    });
    for (const [fabricId, metres] of await metresPerFabric(quote)) await moveStock(fabricId, -metres, 'order', { orderId: order._id, by: staff, note: order.number });
    await StockMove.collection.updateMany({ orderId: order._id }, { $set: { createdAt: created } });
    if (o.stage === 'cancelled') {
      const taken = await StockMove.find({ orderId: order._id, reason: 'order' }).lean();
      for (const m of taken) await moveStock(m.fabricId, -m.change, 'order_cancelled', { orderId: order._id, by: owner, note: order.number });
      await StockMove.collection.updateMany({ orderId: order._id, reason: 'order_cancelled' }, { $set: { createdAt: at(o.daysAgo - 2, 12) } });
      order.stage = 'cancelled';
      order.timeline.push({ stage: 'cancelled', note: 'Customer is moving house. Advance kept as credit.', at: at(o.daysAgo - 2, 12), by: owner } as never);
      await order.save();
    }
    await backdate(Order as never, order._id, created);
    orders[s.customer.name] = order;
  }
  log(`Orders: ${orderStories.length}`);

  // Visits: done, today, this week, and one waiting for a time
  const lead = async (name: string) => (await Lead.findOne({ 'customer.name': name }).lean())!;
  const V = async (type: 'measure' | 'fitting' | 'samples', who: string, offset: number, o: { time?: string; slot?: 'morning' | 'afternoon' | 'evening'; status?: string; fitter?: number; notes?: string; samples?: string[]; mins?: number } = {}) => {
    const l = await lead(who);
    const order = orders[who];
    const slot = o.slot ?? (o.time ? (Number(o.time.slice(0, 2)) < 12 ? 'morning' : Number(o.time.slice(0, 2)) < 16 ? 'afternoon' : 'evening') : 'morning');
    return Visit.create({ type, leadId: l._id, quoteId: l.quoteId, orderId: order?._id, customer: { name: l.customer.name, phone: l.customer.phone },
      address: { line1: `${10 + (l.customer.name.length * 7) % 80}, ${['Shanti', 'Krishna', 'Akshar', 'Sardar', 'Nilkanth'][l.customer.name.length % 5]} Society`, area: l.customer.area, city: 'Rajkot' },
      date: day(offset), slot, startTime: o.time, durationMin: o.mins ?? (type === 'fitting' ? 90 : 60), windowsCount: order?.windowsCount,
      assignedTo: o.fitter === undefined ? undefined : fitters[o.fitter], status: (o.status ?? (o.time ? 'booked' : 'requested')) as 'booked', notes: o.notes, samplesShown: o.samples });
  };
  await V('measure', 'Hetal Gohil', -1, { time: '11:00', status: 'done', fitter: 0, notes: 'Living room window is 8 cm wider than she said. Kitchen needs inside mount.', samples: ['Sand slub', 'Rose blackout', 'Denim weave'] });
  await V('fitting', 'Kavita Joshi', -3, { time: '10:30', status: 'done', fitter: 1, notes: 'Fitted 2 windows. ₹ balance to collect.' });
  await V('measure', 'Amit Kapadia', -5, { time: '17:00', status: 'done', fitter: 0, samples: ['Honey linen', 'Sky sheer'] });
  await V('measure', 'Sneha Pandya', 0, { time: '10:00', fitter: 0 });
  await V('measure', 'Kunal Raval', 0, { time: '12:30', fitter: 1 });
  await V('samples', 'Vikram Solanki', 0, { time: '17:00', fitter: 0, notes: 'Take Olive linen and Sand slub.' });
  await V('fitting', 'Sanjay Trivedi', 1, { time: '11:00', fitter: 1 });
  await V('measure', 'Riya Shah', 2, { slot: 'afternoon' });
  await V('fitting', 'Dev Kothari', 3, { time: '15:00', fitter: 0 });
  await V('samples', 'Fatima Khan', 4, { time: '12:00', fitter: 1, notes: 'Office blinds: grey roller and white zebra.' });
  await V('fitting', 'Meena Parmar', 5, { slot: 'morning' });
  log('Visits: 11');
}

/** Seeds only when the database has no fabrics yet (first start of a fresh demo). */
export async function seedDemoIfEmpty(log: (s: string) => void = () => {}): Promise<boolean> {
  if (await Fabric.exists({})) return false;
  await seedDemo(log);
  return true;
}
