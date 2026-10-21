import { Setting } from './Setting.js';

export interface ShopSettings { hideOutOfStock: boolean; blockOutOfStockQuotes: boolean }
export const DEFAULT_SHOP: ShopSettings = { hideOutOfStock: false, blockOutOfStockQuotes: true };

export async function getShopSettings(): Promise<ShopSettings> {
  const s = await Setting.findOne({ key: 'shop' }).lean();
  return { ...DEFAULT_SHOP, ...((s?.value as Partial<ShopSettings>) ?? {}) };
}
