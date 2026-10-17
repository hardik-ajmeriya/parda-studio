import { Schema } from 'mongoose';

export const customerSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    area: String,
    city: { type: String, default: 'Rajkot' },
    language: { type: String, enum: ['en', 'gu', 'hi'], default: 'en' },
  },
  { _id: false },
);

export const addressSchema = new Schema(
  { line1: String, area: String, city: { type: String, default: 'Rajkot' }, pincode: String },
  { _id: false },
);
