import { Schema, model, type InferSchemaType } from 'mongoose';

const fabricSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    category: { type: String, enum: ['curtain', 'sheer', 'lining', 'blind'], required: true, index: true },
    quality: { type: String, enum: ['economy', 'standard', 'premium'], required: true, index: true },
    type: { type: String, default: 'plain' }, // plain, linen_look, pattern, blackout, dimout, sheer
    pricePerMetre: { type: Number, min: 0 }, // curtain, sheer, lining
    pricePerSqFt: { type: Number, min: 0 }, // blinds
    widthCm: { type: Number, default: 140, min: 50 },
    composition: String,
    lightControl: { type: String, enum: ['sheer', 'filtering', 'dimout', 'blackout'], default: 'filtering' },
    care: String,
    stockMetres: { type: Number, default: 0 },
    lowStockAt: { type: Number, default: 10 },
    colours: [{ _id: false, name: { type: String, required: true }, hex: String, swatchUrl: String }],
    images: [{ _id: false, url: { type: String, required: true }, kind: { type: String, default: 'room' } }],
    description: { en: String, gu: String, hi: String },
    bestFor: [String],
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export type FabricDoc = InferSchemaType<typeof fabricSchema> & { _id: unknown };
export const Fabric = model('Fabric', fabricSchema);
