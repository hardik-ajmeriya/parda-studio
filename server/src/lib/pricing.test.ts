import { describe, expect, it } from 'vitest';
import { DEFAULT_PRICING as R, priceWindow, quoteTotals } from './pricing.js';

const honey = { name: 'Honey linen', widthCm: 140, pricePerMetre: 450 };
const ivory = { name: 'Ivory sheer', widthCm: 280, pricePerMetre: 300 };
const base = { room: 'Living', style: 'pinch_pleat', lining: 'dimout', hardware: 'track', widthCm: 180, heightCm: 210 } as const;

describe('priceWindow', () => {
  it('curtain: widths, metres, stitching, lining, track, fitting', () => {
    const p = priceWindow({ ...base, product: 'curtain' }, honey, null, R);
    // 180 × 2.5 / 140 = 3.2 → 4 widths; 4 × (210 + 30) / 100 = 9.6 m
    expect(p.lines[0]).toMatchObject({ item: 'Honey linen', qty: 9.6, amount: 4320 });
    expect(p.lines[1]).toMatchObject({ qty: 4, amount: 1000 });
    expect(p.lines[2]).toMatchObject({ item: 'Dim-out lining', qty: 9.6, amount: 1728 });
    expect(p.lines[3]).toMatchObject({ item: 'track', qty: 7, amount: 980 }); // ceil(180/30.48 + 1) = 7 ft
    expect(p.lines[4]).toMatchObject({ item: 'Fitting', amount: 300 });
    expect(p.total).toBe(8330);
  });

  it('curtain + sheer adds a sheer panel and a double track', () => {
    const p = priceWindow({ ...base, product: 'curtain_sheer' }, honey, ivory, R);
    const items = p.lines.map((l) => l.item);
    expect(items).toContain('Ivory sheer');
    expect(items).toContain('Stitching · pinch pleat (sheer)');
    expect(p.lines.find((l) => l.item === 'Double track')?.qty).toBe(14);
    expect(items.filter((i) => i.includes('lining'))).toHaveLength(1); // no lining on the sheer
  });

  it('uses measured size when present', () => {
    const p = priceWindow({ ...base, product: 'curtain', measured: { widthCm: 186, heightCm: 212 } }, honey, null, R);
    expect(p.widthCm).toBe(186);
    expect(p.heightCm).toBe(212);
  });

  it('blinds price by square foot', () => {
    const p = priceWindow({ ...base, product: 'blinds', widthCm: 120, heightCm: 150 }, { name: 'Grey roller', pricePerSqFt: 80 }, null, R);
    expect(p.lines[0]).toMatchObject({ unit: 'sq ft', qty: 19.4 });
  });

  it('own hardware has no rod/track line', () => {
    const p = priceWindow({ ...base, product: 'curtain', hardware: 'own' }, honey, null, R);
    expect(p.lines.some((l) => /track|rod/.test(l.item))).toBe(false);
  });

  it('missing sheer throws', () => {
    expect(() => priceWindow({ ...base, product: 'curtain_sheer' }, honey, null, R)).toThrow();
  });
});

describe('quoteTotals', () => {
  it('flat discount and GST', () => {
    expect(quoteTotals([8000, 2000], { type: 'flat', value: 500 }, 5)).toEqual({ subtotal: 10000, discountAmount: 500, gst: 475, total: 9975 });
  });
  it('percent discount never goes below zero', () => {
    expect(quoteTotals([1000], { type: 'percent', value: 150 }, 0).total).toBe(0);
  });
});
