import type { Fabric } from '../../lib/catalog';
import type { EstimateWindow } from '../../hooks/useEstimate';

export type Product = 'curtain_sheer' | 'curtain' | 'sheer' | 'blinds';
export type Quality = 'economy' | 'standard' | 'premium';
export interface StudioWindow extends Omit<EstimateWindow, 'fabricId'> {
  id: string; quality: Quality; fabricId: string | null; mount: 'inside' | 'outside';
}

export const ROOMS = ['Living room', 'Bedroom', 'Kids room', 'Study', 'Dining', 'Kitchen', 'Other'] as const;
export const PRODUCTS: { value: Product; title: string; sub: string; photo: string }[] = [
  { value: 'curtain', title: 'Curtains', sub: 'Lined or unlined', photo: 'room-gold-living' },
  { value: 'curtain_sheer', title: 'Curtain + sheer', sub: 'Two layers', photo: 'room-sofa-tassel' },
  { value: 'sheer', title: 'Sheers only', sub: 'Soft daylight', photo: 'sheer-closeup' },
  { value: 'blinds', title: 'Blinds', sub: 'Priced per sq ft', photo: 'room-arch-window' },
];
export const STYLES = [['eyelet', 'Eyelet'], ['pinch_pleat', 'Pinch pleat'], ['ripple_fold', 'Ripple fold']] as const;
export const LININGS = [['none', 'None'], ['standard', 'Standard'], ['dimout', 'Dim-out'], ['blackout', 'Blackout']] as const;
export const HARDWARE = [['rod', 'Rod'], ['track', 'Track'], ['own', 'I have one']] as const;
export const QUALITIES = [['economy', 'Economy'], ['standard', 'Standard'], ['premium', 'Premium']] as const;

let n = 0;
export const newId = () => `w${Date.now().toString(36)}${(n++).toString(36)}`;

export function newWindow(room: string = 'Living room', partial: Partial<StudioWindow> = {}): StudioWindow {
  return { id: newId(), room, product: 'curtain_sheer', quality: 'standard', fabricId: null, style: 'pinch_pleat',
    lining: 'standard', hardware: 'track', mount: 'outside', widthCm: 180, heightCm: 210, ...partial };
}

export const fabricsFor = (w: StudioWindow, cat: { curtain: Fabric[]; sheer: Fabric[]; blind: Fabric[] }) =>
  w.product === 'blinds' ? cat.blind : w.product === 'sheer' ? cat.sheer : cat.curtain;

/** Fills in missing or mismatched fabric choices so every window can be priced. */
export function fixFabrics(w: StudioWindow, cat: { curtain: Fabric[]; sheer: Fabric[]; blind: Fabric[] }): StudioWindow {
  const list = fabricsFor(w, cat);
  let next = w;
  if (!list.some((f) => f._id === w.fabricId && f.inStock !== false)) {
    const avail = list.filter((f) => f.inStock !== false);
    const pick = avail.find((f) => f.quality === w.quality) ?? avail[0] ?? list[0];
    if (pick) next = { ...next, fabricId: pick._id };
  }
  if (w.product === 'curtain_sheer' && !cat.sheer.some((f) => f._id === w.sheerFabricId && f.inStock !== false)) {
    const avail = cat.sheer.filter((f) => f.inStock !== false);
    const s = avail.find((f) => f.quality === w.quality) ?? avail[0] ?? cat.sheer[0];
    if (s) next = { ...next, sheerFabricId: s._id };
  }
  if (w.product !== 'curtain_sheer' && next.sheerFabricId) next = { ...next, sheerFabricId: undefined };
  if ((w.product === 'sheer' || w.product === 'blinds') && next.lining !== 'none') next = { ...next, lining: 'none' };
  return next;
}

export const sizeError = (w: StudioWindow) =>
  w.widthCm < 30 || w.widthCm > 1200 ? 'Width should be 30 to 1200 cm' : w.heightCm < 30 || w.heightCm > 600 ? 'Height should be 30 to 600 cm' : null;

export function toEstimate(w: StudioWindow): EstimateWindow | null {
  if (!w.fabricId || sizeError(w)) return null;
  if (w.product === 'curtain_sheer' && !w.sheerFabricId) return null;
  return { room: w.room, product: w.product, fabricId: w.fabricId, sheerFabricId: w.product === 'curtain_sheer' ? w.sheerFabricId : undefined,
    style: w.style, lining: w.lining, hardware: w.hardware, widthCm: w.widthCm, heightCm: w.heightCm };
}
