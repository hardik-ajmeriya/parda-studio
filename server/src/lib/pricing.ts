// Price calculator. Pure functions: the same code can run in the browser for the live estimate.

export type Style = 'eyelet' | 'pinch_pleat' | 'ripple_fold';
export type Lining = 'none' | 'standard' | 'dimout' | 'blackout';
export type Hardware = 'rod' | 'track' | 'own';
export type Product = 'curtain' | 'curtain_sheer' | 'sheer' | 'blinds';

export interface PricingRules {
  stitching: Record<Style, number>; // ₹ per width of fabric
  fullness: Record<Style, number>; // fabric width multiplier
  liningPerMetre: Record<Lining, number>;
  hardwarePerFt: Record<Hardware, number>;
  fittingPerWindow: number;
  hemAllowanceCm: number;
  gstPercent: number;
  roundTo: number;
}

// Sample numbers only. The shop replaces them in Settings.
export const DEFAULT_PRICING: PricingRules = {
  stitching: { eyelet: 150, pinch_pleat: 250, ripple_fold: 300 },
  fullness: { eyelet: 2.0, pinch_pleat: 2.5, ripple_fold: 2.2 },
  liningPerMetre: { none: 0, standard: 120, dimout: 180, blackout: 240 },
  hardwarePerFt: { rod: 90, track: 140, own: 0 },
  fittingPerWindow: 300,
  hemAllowanceCm: 30,
  gstPercent: 0,
  roundTo: 10,
};

export interface PriceFabric { name: string; widthCm?: number | null; pricePerMetre?: number | null; pricePerSqFt?: number | null }
export interface WindowInput {
  room: string; product: Product; style: Style; lining: Lining; hardware: Hardware;
  widthCm: number; heightCm: number; measured?: { widthCm?: number | null; heightCm?: number | null } | null;
}
export interface Line { item: string; qty: number; unit: string; rate: number; amount: number }

const up1 = (n: number) => Math.ceil(n * 10 - 1e-9) / 10; // round up to 0.1
const label: Record<Style, string> = { eyelet: 'eyelet', pinch_pleat: 'pinch pleat', ripple_fold: 'ripple fold' };

export function priceWindow(w: WindowInput, fabric: PriceFabric | null, sheer: PriceFabric | null, r: PricingRules) {
  const width = w.measured?.widthCm || w.widthCm;
  const height = w.measured?.heightCm || w.heightCm;
  const lines: Line[] = [];
  const add = (item: string, qty: number, unit: string, rate: number) =>
    lines.push({ item, qty, unit, rate, amount: Math.round(qty * rate) });

  if (w.product === 'blinds') {
    if (!fabric?.pricePerSqFt) throw new Error('Blind fabric has no price per sq ft');
    add(/blind$/i.test(fabric.name) ? fabric.name : `${fabric.name} blind`, up1((width * height) / 929.0304), 'sq ft', fabric.pricePerSqFt);
  } else {
    const panel = (f: PriceFabric, what: string, withLining: boolean) => {
      if (!f.pricePerMetre) throw new Error(`${f.name} has no price per metre`);
      const widths = Math.max(1, Math.ceil((width * r.fullness[w.style]) / (f.widthCm || 140)));
      const metres = up1((widths * (height + r.hemAllowanceCm)) / 100);
      add(f.name, metres, 'm', f.pricePerMetre);
      add(`Stitching · ${label[w.style]}${what}`, widths, 'width', r.stitching[w.style]);
      if (withLining && w.lining !== 'none') add(`${w.lining === 'dimout' ? 'Dim-out' : w.lining[0].toUpperCase() + w.lining.slice(1)} lining`, metres, 'm', r.liningPerMetre[w.lining]);
    };
    if (w.product !== 'sheer') {
      if (!fabric) throw new Error('Main fabric is required');
      panel(fabric, '', true);
    }
    if (w.product !== 'curtain') {
      const s = w.product === 'sheer' ? fabric : sheer;
      if (!s) throw new Error('Sheer fabric is required');
      panel(s, ' (sheer)', false);
    }
    if (w.hardware !== 'own') {
      const ft = Math.ceil(width / 30.48 + 1);
      const layers = w.product === 'curtain_sheer' ? 2 : 1;
      add(`${layers === 2 ? 'Double ' : ''}${w.hardware === 'track' ? 'track' : 'rod'}`, ft * layers, 'ft', r.hardwarePerFt[w.hardware]);
    }
  }
  add('Fitting', 1, 'window', r.fittingPerWindow);
  const sum = lines.reduce((s, l) => s + l.amount, 0);
  const total = r.roundTo > 0 ? Math.ceil(sum / r.roundTo) * r.roundTo : sum;
  return { widthCm: width, heightCm: height, lines, total };
}

export function quoteTotals(windowTotals: number[], discount: { type: 'flat' | 'percent'; value: number } | null, gstPercent: number) {
  const subtotal = windowTotals.reduce((s, n) => s + n, 0);
  const raw = !discount ? 0 : discount.type === 'percent' ? (subtotal * discount.value) / 100 : discount.value;
  const discountAmount = Math.min(subtotal, Math.round(raw));
  const gst = Math.round(((subtotal - discountAmount) * gstPercent) / 100);
  return { subtotal, discountAmount, gst, total: subtotal - discountAmount + gst };
}
