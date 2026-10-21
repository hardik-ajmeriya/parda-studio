import { Schema, model } from 'mongoose';
import { customerSchema } from './shared.js';

const lineSchema = new Schema({ item: String, qty: Number, unit: String, rate: Number, amount: Number }, { _id: false });

const windowSchema = new Schema({
  room: { type: String, required: true },
  product: { type: String, enum: ['curtain', 'curtain_sheer', 'sheer', 'blinds'], required: true },
  fabricId: { type: Schema.Types.ObjectId, ref: 'Fabric' },
  colour: String,
  sheerFabricId: { type: Schema.Types.ObjectId, ref: 'Fabric' },
  style: { type: String, enum: ['eyelet', 'pinch_pleat', 'ripple_fold'], default: 'pinch_pleat' },
  lining: { type: String, enum: ['none', 'standard', 'dimout', 'blackout'], default: 'none' },
  hardware: { type: String, enum: ['rod', 'track', 'own'], default: 'track' },
  mount: { type: String, enum: ['inside', 'outside'], default: 'outside' },
  openFrom: { type: String, enum: ['both_sides', 'one_side'], default: 'both_sides' },
  widthCm: { type: Number, required: true },
  heightCm: { type: Number, required: true },
  measured: { widthCm: Number, heightCm: Number },
  photos: [String],
  lines: [lineSchema],
  total: Number,
});

const quoteSchema = new Schema(
  {
    number: { type: String, required: true, unique: true },
    publicToken: { type: String, required: true, unique: true },
    customer: { type: customerSchema, required: true },
    source: { type: String, enum: ['website', 'ai_chat', 'whatsapp', 'walk_in', 'call'], default: 'website' },
    leadId: { type: Schema.Types.ObjectId, ref: 'Lead' },
    windows: [windowSchema],
    subtotal: Number,
    discount: { type: { type: String, enum: ['flat', 'percent'], default: 'flat' }, value: { type: Number, default: 0 } },
    discountAmount: { type: Number, default: 0 },
    gstPercent: { type: Number, default: 0 },
    gst: { type: Number, default: 0 },
    total: Number,
    advancePercent: { type: Number, default: 50 },
    wantsVisit: { type: Boolean, default: false },
    status: { type: String, enum: ['submitted', 'draft', 'sent', 'accepted', 'expired'], default: 'submitted', index: true },
    validUntil: Date,
    sentAt: Date,
    notes: String,
  },
  { timestamps: true },
);

export const Quote = model('Quote', quoteSchema);
