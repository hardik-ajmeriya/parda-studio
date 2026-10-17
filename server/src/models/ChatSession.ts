import { Schema, model } from 'mongoose';

const chatSchema = new Schema(
  {
    language: { type: String, enum: ['en', 'gu', 'hi'], default: 'en' },
    messages: [{ _id: false, role: { type: String, enum: ['user', 'assistant'] }, text: String, at: { type: Date, default: Date.now } }],
    context: { room: String, facing: String, fabricIds: [String], quoteId: String },
    leadId: { type: Schema.Types.ObjectId, ref: 'Lead' },
  },
  { timestamps: true },
);

export const ChatSession = model('ChatSession', chatSchema);
