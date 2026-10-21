import { Router } from 'express';
import { z } from 'zod';
import { Fabric } from '../../models/Fabric.js';
import { AppError, ok } from '../../lib/http.js';
import { getShopSettings } from '../../models/ShopSettings.js';

const listQuery = z.object({
  category: z.enum(['curtain', 'sheer', 'lining', 'blind']).optional(),
  quality: z.enum(['economy', 'standard', 'premium']).optional(),
  type: z.string().max(30).optional(),
  colour: z.string().max(30).optional(),
  q: z.string().max(60).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

const PUBLIC_FIELDS = '-lowStockAt -__v';
// Customers see in stock / out of stock, never the metres.
const publicView = <T extends { stockMetres?: number | null; category?: string }>(f: T) => {
  const { stockMetres, ...rest } = f;
  return { ...rest, inStock: f.category === 'blind' || (stockMetres ?? 0) > 0 };
};
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const fabricsRouter = Router();

fabricsRouter.get('/', async (req, res) => {
  const parsed = listQuery.safeParse(Object.fromEntries(Object.entries(req.query).filter(([, v]) => v !== '')));
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Bad filter', Object.fromEntries(parsed.error.issues.map((i) => [i.path.join('.'), i.message])));
  const { category, quality, type, colour, q, page, limit } = parsed.data;
  const filter: Record<string, unknown> = { isActive: true };
  if ((await getShopSettings()).hideOutOfStock) filter.$or = [{ category: 'blind' }, { stockMetres: { $gt: 0 } }];
  if (category) filter.category = category;
  if (quality) filter.quality = quality;
  if (type) filter.type = type;
  if (colour) filter['colours.name'] = new RegExp(`^${escape(colour)}$`, 'i');
  if (q) filter.name = new RegExp(escape(q), 'i');
  const [items, total] = await Promise.all([
    Fabric.find(filter).select(PUBLIC_FIELDS).sort({ quality: 1, name: 1 }).skip((page - 1) * limit).limit(limit).lean(),
    Fabric.countDocuments(filter),
  ]);
  return ok(res, { items: items.map(publicView), total, page, limit });
});

fabricsRouter.get('/:slug', async (req, res) => {
  const fabric = await Fabric.findOne({ slug: String(req.params.slug).toLowerCase(), isActive: true }).select(PUBLIC_FIELDS).lean();
  if (!fabric) throw new AppError(404, 'NOT_FOUND', 'Fabric not found');
  return ok(res, publicView(fabric));
});
