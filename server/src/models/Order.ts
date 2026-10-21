import { Schema, model } from 'mongoose';
import { customerSchema } from './shared.js';

export const STAGES = ['advance_paid', 'stitching', 'ready_to_fit', 'fitted', 'closed'] as const;
export type Stage = (typeof STAGES)[number] | 'cancelled';

const paymentSchema = new Schema({
  amount: { type: Number, required: true, min: 1 },
  method: { type: String, enum: ['cash', 'upi', 'card', 'bank'], required: true },
  reference: String,
  at: { type: Date, default: Date.now },
  by: { type: Schema.Types.ObjectId, ref: 'User' },
}, { _id: true });

const orderSchema = new Schema(
  {
    number: { type: String, required: true, unique: true },
    quoteId: { type: Schema.Types.ObjectId, ref: 'Quote', required: true, unique: true },
    leadId: { type: Schema.Types.ObjectId, ref: 'Lead' },
    customer: { type: customerSchema, required: true },
    windowsCount: Number,
    stage: { type: String, enum: [...STAGES, 'cancelled'], default: 'advance_paid', index: true },
    dueDate: { type: String, index: true }, // YYYY-MM-DD
    total: { type: Number, required: true },
    payments: [paymentSchema],
    paid: { type: Number, default: 0 },
    balance: { type: Number, default: 0 },
    timeline: [{ _id: false, stage: String, note: String, at: { type: Date, default: Date.now }, by: { type: Schema.Types.ObjectId, ref: 'User' } }],
    fittedAt: Date,
    reviewAskedAt: Date,
  },
  { timestamps: true },
);

export const Order = model('Order', orderSchema);
