import { Router } from 'express';
import { z } from 'zod';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { AppError, ok } from '../../lib/http.js';
import { toId } from '../../lib/ids.js';
import { parseCsv } from '../../lib/csv.js';
import { Fabric } from '../../models/Fabric.js';
import { aiEnabled, askClaude, parseJsonReply, type ImageBlock } from '../ai/claude.js';
import { templateDescription } from './fabric-text.js';
import { StockMove } from '../../models/StockMove.js';
import { moveStock, setStock } from '../stock/stock.service.js';

export const UPLOAD_ROOT = path.resolve(process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads'));
const FABRIC_DIR = path.join(UPLOAD_ROOT, 'fabrics');
fs.mkdirSync(FABRIC_DIR, { recursive: true });

const MIME_EXT: Record<string, string> = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const imageUpload = multer({
  storage: multer.diskStorage({
    destination: FABRIC_DIR,
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${MIME_EXT[file.mimetype]}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 6 },
  fileFilter: (_req, file, cb) => (MIME_EXT[file.mimetype] ? cb(null, true) : cb(new AppError(400, 'BAD_FILE', 'Only JPG, PNG or WebP photos'))),
});
const csvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => (/csv|text|excel/.test(file.mimetype) || file.originalname.endsWith('.csv') ? cb(null, true) : cb(new AppError(400, 'BAD_FILE', 'Upload a .csv file'))),
});

const colour = z.object({ name: z.string().trim().min(1).max(30), hex: z.string().regex(/^#[0-9a-f]{6}$/i).optional() });
const base = {
  name: z.string().trim().min(2).max(60),
  category: z.enum(['curtain', 'sheer', 'lining', 'blind']),
  quality: z.enum(['economy', 'standard', 'premium']),
  type: z.string().trim().max(30).default('plain'),
  pricePerMetre: z.number().min(0).max(100000).optional(),
  pricePerSqFt: z.number().min(0).max(100000).optional(),
  widthCm: z.number().min(50).max(400).default(140),
  composition: z.string().trim().max(120).optional(),
  lightControl: z.enum(['sheer', 'filtering', 'dimout', 'blackout']).default('filtering'),
  care: z.string().trim().max(200).optional(),
  stockMetres: z.number().min(0).max(100000).default(0),
  lowStockAt: z.number().min(0).max(10000).default(10),
  colours: z.array(colour).max(20).default([]),
  bestFor: z.array(z.string().trim().max(30)).max(10).default([]),
  isActive: z.boolean().default(true),
  description: z.object({ en: z.string().max(1000).optional(), gu: z.string().max(1000).optional(), hi: z.string().max(1000).optional() }).optional(),
};
const createSchema = z.object(base).refine((f) => (f.category === 'blind' ? f.pricePerSqFt !== undefined : f.pricePerMetre !== undefined),
  { message: 'Enter a price (per metre, or per sq ft for blinds)', path: ['pricePerMetre'] });
const updateSchema = z.object(Object.fromEntries(Object.entries(base).map(([k, v]) => [k, (v as z.ZodType).optional()])) as { [K in keyof typeof base]: z.ZodOptional<z.ZodType> })
  .refine((b) => Object.values(b).some((v) => v !== undefined), { message: 'Nothing to update' });
const aiSchema = z.object({
  languages: z.array(z.enum(['en', 'gu', 'hi'])).min(1).default(['en', 'gu', 'hi']),
  tone: z.enum(['warm', 'short', 'premium']).default('warm'),
  maxWords: z.number().int().min(15).max(120).default(45),
  useImages: z.boolean().default(true),
});

const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'fabric';
async function uniqueSlug(name: string) {
  const base = slugify(name);
  let slug = base;
  for (let n = 2; await Fabric.exists({ slug }); n++) slug = `${base}-${n}`;
  return slug;
}
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const adminFabricsRouter = Router();
adminFabricsRouter.use(requireAuth, requireRole('owner', 'staff'));

adminFabricsRouter.get('/', async (req, res) => {
  const { category, q, show } = req.query as Record<string, string | undefined>;
  const filter: Record<string, unknown> = {};
  if (category) filter.category = category;
  if (q) filter.name = new RegExp(escape(q), 'i');
  if (show === 'active') filter.isActive = true;
  if (show === 'hidden') filter.isActive = false;
  const items = await Fabric.find(filter).sort({ category: 1, name: 1 }).lean();
  const stocked = items.filter((f) => f.category !== 'blind');
  const low = stocked.filter((f) => f.isActive && (f.stockMetres ?? 0) > 0 && (f.stockMetres ?? 0) <= (f.lowStockAt ?? 10)).length;
  const out = stocked.filter((f) => f.isActive && (f.stockMetres ?? 0) <= 0).length;
  return ok(res, { items, total: items.length, stock: { low, out } });
});

adminFabricsRouter.post('/', validateBody(createSchema), async (req, res) => {
  const { stockMetres, ...rest } = req.body;
  const fabric = await Fabric.create({ ...rest, stockMetres: 0, slug: await uniqueSlug(req.body.name) });
  if (stockMetres) { await moveStock(fabric._id, stockMetres, 'opening', { by: req.auth!.sub, note: 'Opening stock' }); fabric.stockMetres = stockMetres; }
  return ok(res, fabric, 201);
});

// Import must come before "/:id" routes.
adminFabricsRouter.post('/import', csvUpload.single('file'), async (req, res) => {
  if (!req.file) throw new AppError(400, 'BAD_FILE', 'Attach the CSV as "file"');
  const mode = req.body?.mode === 'update_all' ? 'update_all' : 'update_prices';
  const rows = parseCsv(req.file.buffer.toString('utf8'));
  if (!rows.length) throw new AppError(400, 'BAD_FILE', 'The CSV is empty');
  if (!('name' in rows[0]) && !('slug' in rows[0])) throw new AppError(400, 'BAD_FILE', 'The CSV needs a "name" or "slug" column');
  const num = (v?: string) => (v === undefined || v === '' ? undefined : Number(v.replace(/[₹,\s]/g, '')));
  let updated = 0;
  const notFound: string[] = [], errors: { row: number; message: string }[] = [];
  for (const [i, r] of rows.entries()) {
    const set: Record<string, unknown> = {};
    for (const k of ['pricePerMetre', 'pricePerSqFt', 'stockMetres'] as const) {
      const v = num(r[k]);
      if (v === undefined) continue;
      if (!Number.isFinite(v) || v < 0) { errors.push({ row: i + 2, message: `${k} is not a number` }); continue; }
      set[k] = v;
    }
    if (mode === 'update_all' && r.quality && ['economy', 'standard', 'premium'].includes(r.quality)) set.quality = r.quality;
    if (!Object.keys(set).length) continue;
    const match = r.slug ? { slug: r.slug.toLowerCase() } : { name: new RegExp(`^${escape(r.name)}$`, 'i') };
    const fab = await Fabric.findOne(match).select('_id').lean();
    if (!fab) { notFound.push(r.slug || r.name); continue; }
    const { stockMetres, ...prices } = set as { stockMetres?: number };
    if (Object.keys(prices).length) await Fabric.updateOne({ _id: fab._id }, { $set: prices });
    if (stockMetres !== undefined) await setStock(fab._id, stockMetres, 'import', { by: req.auth!.sub, note: req.file.originalname });
    updated++;
  }
  return ok(res, { rows: rows.length, updated, notFound, errors });
});

adminFabricsRouter.get('/:id', async (req, res) => {
  const f = await Fabric.findById(toId(req.params.id, 'Fabric')).lean();
  if (!f) throw new AppError(404, 'NOT_FOUND', 'Fabric not found');
  return ok(res, f);
});

adminFabricsRouter.patch('/:id', validateBody(updateSchema), async (req, res) => {
  const id = toId(req.params.id, 'Fabric');
  const set: Record<string, unknown> = { ...req.body };
  // Stock changes always go through the stock log.
  if (typeof set.stockMetres === 'number') { await setStock(id, set.stockMetres, 'adjust', { by: req.auth!.sub, note: 'Edited in fabric form' }); delete set.stockMetres; }
  if (set.description) { for (const [k, v] of Object.entries(set.description as object)) set[`description.${k}`] = v; delete set.description; }
  const f = Object.keys(set).length ? await Fabric.findByIdAndUpdate(id, { $set: set }, { new: true, runValidators: true }).lean() : await Fabric.findById(id).lean();
  if (!f) throw new AppError(404, 'NOT_FOUND', 'Fabric not found');
  return ok(res, f);
});

const stockSchema = z.object({
  mode: z.enum(['received', 'set']),
  metres: z.number().min(0, 'Enter metres').max(100000),
  note: z.string().trim().max(200).optional(),
});
// "+ Received 50 m" or a stock-take "There are 37 m".
adminFabricsRouter.post('/:id/stock', validateBody(stockSchema), async (req, res) => {
  const id = toId(req.params.id, 'Fabric');
  const b = req.body as z.infer<typeof stockSchema>;
  if (!(await Fabric.exists({ _id: id }))) throw new AppError(404, 'NOT_FOUND', 'Fabric not found');
  const move = b.mode === 'received'
    ? await moveStock(id, b.metres, 'restock', { by: req.auth!.sub, note: b.note })
    : await setStock(id, b.metres, 'adjust', { by: req.auth!.sub, note: b.note ?? 'Stock count' });
  const f = await Fabric.findById(id).select('stockMetres').lean();
  return ok(res, { stockMetres: f?.stockMetres ?? 0, move }, 201);
});

adminFabricsRouter.get('/:id/stock', async (req, res) => {
  const moves = await StockMove.find({ fabricId: toId(req.params.id, 'Fabric') }).sort({ createdAt: -1 }).limit(100)
    .populate('by', 'name').populate('orderId', 'number').lean();
  return ok(res, { items: moves });
});

// Remove one photo (and its file if it was uploaded here).
adminFabricsRouter.delete('/:id/images', validateBody(z.object({ url: z.string().min(1).max(300) })), async (req, res) => {
  const url = req.body.url as string;
  const f = await Fabric.findByIdAndUpdate(toId(req.params.id, 'Fabric'), { $pull: { images: { url } } }, { new: true }).lean();
  if (!f) throw new AppError(404, 'NOT_FOUND', 'Fabric not found');
  if (url.startsWith('/uploads/fabrics/')) {
    const file = path.join(UPLOAD_ROOT, url.replace('/uploads/', ''));
    if (file.startsWith(FABRIC_DIR) && !(await Fabric.exists({ 'images.url': url }))) fs.rmSync(file, { force: true });
  }
  return ok(res, { images: f.images });
});

// New photo order; the first photo is the main one on the website.
adminFabricsRouter.put('/:id/images', validateBody(z.object({ urls: z.array(z.string().max(300)).max(30) })), async (req, res) => {
  const f = await Fabric.findById(toId(req.params.id, 'Fabric'));
  if (!f) throw new AppError(404, 'NOT_FOUND', 'Fabric not found');
  const urls = req.body.urls as string[];
  const current = f.images ?? [];
  if (urls.length !== current.length || !urls.every((u) => current.some((i) => i.url === u))) throw new AppError(400, 'VALIDATION_ERROR', 'Send every photo once, in the new order');
  f.set('images', urls.map((u) => current.find((i) => i.url === u)!));
  await f.save();
  return ok(res, { images: f.images });
});

adminFabricsRouter.post('/:id/images', imageUpload.array('images', 6), async (req, res) => {
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  if (!files.length) throw new AppError(400, 'BAD_FILE', 'Attach one or more photos as "images"');
  const kind = ['room', 'closeup', 'drape', 'swatch'].includes(req.body?.kind) ? req.body.kind : 'room';
  const added = files.map((f) => ({ url: `/uploads/fabrics/${f.filename}`, kind }));
  const fabric = await Fabric.findByIdAndUpdate(toId(req.params.id, 'Fabric'), { $push: { images: { $each: added } } }, { new: true }).lean();
  if (!fabric) {
    for (const f of files) fs.rmSync(f.path, { force: true });
    throw new AppError(404, 'NOT_FOUND', 'Fabric not found');
  }
  return ok(res, { added, images: fabric.images }, 201);
});

adminFabricsRouter.post('/:id/ai-description', validateBody(aiSchema), async (req, res) => {
  const f = await Fabric.findById(toId(req.params.id, 'Fabric')).lean();
  if (!f) throw new AppError(404, 'NOT_FOUND', 'Fabric not found');
  const o = req.body as z.infer<typeof aiSchema>;
  let description: Record<string, string> | null = null;
  let usedImage = false;

  if (aiEnabled) {
    try {
      const content: (ImageBlock | { type: 'text'; text: string })[] = [];
      const local = o.useImages ? f.images?.find((i) => i.url.startsWith('/uploads/')) : undefined;
      if (local) {
        const file = path.join(UPLOAD_ROOT, local.url.replace('/uploads/', ''));
        const ext = path.extname(file).toLowerCase();
        const media = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
        if (fs.existsSync(file)) { content.push({ type: 'image', source: { type: 'base64', media_type: media, data: fs.readFileSync(file).toString('base64') } }); usedImage = true; }
      }
      const facts = { name: f.name, category: f.category, quality: f.quality, type: f.type, lightControl: f.lightControl, composition: f.composition, colours: f.colours?.map((c) => c.name), bestFor: f.bestFor };
      content.push({ type: 'text', text: JSON.stringify(facts) });
      const langs = o.languages.map((l) => ({ en: 'en: English', gu: 'gu: Gujarati (ગુજરાતી script)', hi: 'hi: Hindi (Devanagari script)' })[l]).join('; ');
      description = parseJsonReply<Record<string, string>>(await askClaude(
        `You write product descriptions for Parda Studio, a made-to-measure curtain shop in Rajkot. Describe this fabric for the website${usedImage ? ' using the photo for texture and feel' : ''}. Tone: ${o.tone}. Max ${o.maxWords} words per language. Say how it handles light and which rooms it suits. No prices, no brand names, no claims you cannot see. Languages: ${langs}. Return ONLY JSON with those language codes as keys.`,
        [{ role: 'user', content }], 900));
    } catch (err) { console.error('AI description failed, using template:', (err as Error).message); }
  }
  const t = templateDescription(f);
  const out = Object.fromEntries(o.languages.map((l) => [l, description?.[l]?.trim() || t[l]]));
  return ok(res, { description: out, ai: aiEnabled && !!description, usedImage, saved: false });
});
