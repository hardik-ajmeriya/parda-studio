import { Schema, model } from 'mongoose';
import { addressSchema } from './shared.js';

const visitSchema = new Schema(
  {
    type: { type: String, enum: ['measure', 'fitting', 'samples'], required: true },
    leadId: { type: Schema.Types.ObjectId, ref: 'Lead' },
    quoteId: { type: Schema.Types.ObjectId, ref: 'Quote' },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order' },
    customer: { name: { type: String, required: true }, phone: { type: String, required: true } },
    address: addressSchema,
    date: { type: String, required: true, index: true }, // YYYY-MM-DD (shop time)
    slot: { type: String, enum: ['morning', 'afternoon', 'evening'] },
    startTime: String, // HH:mm, set by the shop
    durationMin: { type: Number, default: 60 },
    windowsCount: Number,
    needs: [String],
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User' },
    status: { type: String, enum: ['requested', 'booked', 'done', 'cancelled'], default: 'requested', index: true },
    notes: String,
    samplesShown: [String],
  },
  { timestamps: true },
);

export const Visit = model('Visit', visitSchema);
