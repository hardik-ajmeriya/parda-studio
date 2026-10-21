import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { ok } from '../../lib/http.js';
import { Setting, getPricing } from '../../models/Setting.js';
import { priceWindow } from '../../lib/pricing.js';
import { getShopSettings } from '../../models/ShopSettings.js';

const money = z.number().min(0).max(100000);
const pricingSchema = z.object({
  stitching: z.object({ eyelet: money, pinch_pleat: money, ripple_fold: money }),
  fullness: z.object({ eyelet: z.number().min(1).max(4), pinch_pleat: z.number().min(1).max(4), ripple_fold: z.number().min(1).max(4) }),
  liningPerMetre: z.object({ standard: money, dimout: money, blackout: money, none: money.default(0) }),
  hardwarePerFt: z.object({ rod: money, track: money, own: money.default(0) }),
  fittingPerWindow: money,
  hemAllowanceCm: z.number().min(0).max(100),
  gstPercent: z.number().min(0).max(28),
  roundTo: z.number().int().min(0).max(1000),
});

// A fixed sample window so the owner can see what a change does to a typical price.
const sampleFabric = { name: 'Sample fabric', widthCm: 140, pricePerMetre: 450 };
const example = (r: z.infer<typeof pricingSchema>) =>
  priceWindow({ room: 'Example', product: 'curtain', style: 'pinch_pleat', lining: 'dimout', hardware: 'track', widthCm: 180, heightCm: 210 }, sampleFabric, null, r);

export const settingsRouter = Router();
settingsRouter.use(requireAuth, requireRole('owner', 'staff'));

settingsRouter.get('/pricing', async (_req, res) => {
  const rules = await getPricing();
  return ok(res, { rules, example: { window: '180 × 210 cm, ₹450/m fabric, pinch pleat, dim-out, track', total: example(rules as never).total } });
});

// Only the owner changes prices.
settingsRouter.put('/pricing', requireRole('owner'), validateBody(pricingSchema), async (req, res) => {
  const rules = req.body as z.infer<typeof pricingSchema>;
  await Setting.updateOne({ key: 'pricing' }, { $set: { value: rules } }, { upsert: true });
  return ok(res, { rules, example: { window: '180 × 210 cm, ₹450/m fabric, pinch pleat, dim-out, track', total: example(rules).total } });
});

const shopSchema = z.object({ hideOutOfStock: z.boolean(), blockOutOfStockQuotes: z.boolean() });
settingsRouter.get('/shop', async (_req, res) => ok(res, await getShopSettings()));
settingsRouter.put('/shop', requireRole('owner'), validateBody(shopSchema), async (req, res) => {
  await Setting.updateOne({ key: 'shop' }, { $set: { value: req.body } }, { upsert: true });
  return ok(res, req.body);
});
