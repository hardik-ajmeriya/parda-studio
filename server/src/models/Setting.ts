import { Schema, model } from 'mongoose';
import { DEFAULT_PRICING, type PricingRules } from '../lib/pricing.js';

const settingSchema = new Schema({ key: { type: String, required: true, unique: true }, value: Schema.Types.Mixed }, { timestamps: true });
export const Setting = model('Setting', settingSchema);

export async function getPricing(): Promise<PricingRules> {
  const s = await Setting.findOne({ key: 'pricing' }).lean();
  return { ...DEFAULT_PRICING, ...((s?.value as Partial<PricingRules>) ?? {}) };
}
