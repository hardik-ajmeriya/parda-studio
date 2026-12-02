import { Schema, model } from 'mongoose';

const counterSchema = new Schema({ _id: { type: String, required: true }, seq: { type: Number, default: 0 } });
const Counter = model('Counter', counterSchema);

/** Atomic running number, e.g. nextNumber('quote', 'QT') → QT-0001 */
export async function nextNumber(name: string, prefix: string): Promise<string> {
  const c = await Counter.findOneAndUpdate({ _id: name }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' });
  return `${prefix}-${String(c.seq).padStart(4, '0')}`;
}
