import { Schema, model } from 'mongoose';

// Every change to a fabric's stock, so the shop can see who changed it, when and why.
const stockMoveSchema = new Schema(
  {
    fabricId: { type: Schema.Types.ObjectId, ref: 'Fabric', required: true, index: true },
    change: { type: Number, required: true }, // metres, + in / - out
    balanceAfter: { type: Number, required: true },
    reason: { type: String, enum: ['order', 'order_cancelled', 'restock', 'adjust', 'import', 'opening'], required: true },
    note: String,
    orderId: { type: Schema.Types.ObjectId, ref: 'Order' },
    by: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const StockMove = model('StockMove', stockMoveSchema);
