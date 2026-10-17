import { Schema, model } from 'mongoose';
import { customerSchema } from './shared.js';

const leadSchema = new Schema(
  {
    customer: { type: customerSchema, required: true },
    source: { type: String, enum: ['website', 'ai_chat', 'whatsapp', 'walk_in', 'call'], required: true, index: true },
    status: { type: String, enum: ['new', 'called', 'visit_booked', 'quote_sent', 'won', 'lost'], default: 'new', index: true },
    need: String,
    notes: String,
    quoteId: { type: Schema.Types.ObjectId, ref: 'Quote' },
    chatSessionId: { type: Schema.Types.ObjectId, ref: 'ChatSession' },
    aiSummary: { text: String, chance: String, estimate: Number, nextStep: String, generatedAt: Date },
  },
  { timestamps: true },
);

export const Lead = model('Lead', leadSchema);
