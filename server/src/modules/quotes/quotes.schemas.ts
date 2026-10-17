import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
export const phone = z.string().trim().regex(/^\+?\d{10,13}$/, 'Enter a valid mobile number');

export const windowInput = z.object({
  room: z.string().trim().min(1).max(40),
  product: z.enum(['curtain', 'curtain_sheer', 'sheer', 'blinds']),
  fabricId: objectId,
  colour: z.string().max(30).optional(),
  sheerFabricId: objectId.optional(),
  style: z.enum(['eyelet', 'pinch_pleat', 'ripple_fold']).default('pinch_pleat'),
  lining: z.enum(['none', 'standard', 'dimout', 'blackout']).default('none'),
  hardware: z.enum(['rod', 'track', 'own']).default('track'),
  mount: z.enum(['inside', 'outside']).default('outside'),
  openFrom: z.enum(['both_sides', 'one_side']).default('both_sides'),
  widthCm: z.number().min(30, 'Width looks too small').max(1200, 'Width looks too big'),
  heightCm: z.number().min(30, 'Height looks too small').max(600, 'Height looks too big'),
}).refine((w) => w.product !== 'curtain_sheer' || !!w.sheerFabricId, { message: 'Pick a sheer fabric', path: ['sheerFabricId'] });

export const estimateSchema = z.object({ windows: z.array(windowInput).min(1, 'Add at least one window').max(20) });

export const customerInput = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(60),
  phone,
  area: z.string().trim().max(60).optional(),
  city: z.string().trim().max(40).default('Rajkot'),
  language: z.enum(['en', 'gu', 'hi']).default('en'),
});

export const createQuoteSchema = z.object({
  customer: customerInput,
  windows: z.array(windowInput).min(1).max(20),
  source: z.enum(['website', 'ai_chat']).default('website'),
  wantsVisit: z.boolean().default(false),
  consent: z.object({ whatsapp: z.boolean().default(false), terms: z.literal(true, { message: 'Please accept the terms' }) }),
});

export type WindowIn = z.infer<typeof windowInput>;
