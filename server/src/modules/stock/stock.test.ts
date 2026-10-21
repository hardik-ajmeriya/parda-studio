import { describe, expect, it, vi } from 'vitest';

const H = 'aaaaaaaaaaaaaaaaaaaaaaa1', S = 'aaaaaaaaaaaaaaaaaaaaaaa2', B = 'aaaaaaaaaaaaaaaaaaaaaaa3';
vi.mock('../../models/Fabric.js', () => ({
  Fabric: { find: () => ({ select: () => ({ lean: async () => [
    { _id: 'aaaaaaaaaaaaaaaaaaaaaaa1', name: 'Honey linen', category: 'curtain' },
    { _id: 'aaaaaaaaaaaaaaaaaaaaaaa2', name: 'Ivory sheer', category: 'sheer' },
    { _id: 'aaaaaaaaaaaaaaaaaaaaaaa3', name: 'Grey roller blind', category: 'blind' },
  ] }) }) },
}));
vi.mock('../../models/StockMove.js', () => ({ StockMove: {} }));

describe('metresPerFabric', () => {
  it('adds up fabric metres across windows and skips lining and blinds', async () => {
    const { metresPerFabric } = await import('./stock.service.js');
    const need = await metresPerFabric({ windows: [
      { fabricId: H, sheerFabricId: S, lines: [{ item: 'Honey linen', unit: 'm', qty: 9.6 }, { item: 'Dim-out lining', unit: 'm', qty: 9.6 }, { item: 'Ivory sheer', unit: 'm', qty: 4.8 }] },
      { fabricId: H, lines: [{ item: 'Honey linen', unit: 'm', qty: 5.4 }] },
      { fabricId: B, lines: [{ item: 'Grey roller blind', unit: 'sq ft', qty: 19 }] },
    ] });
    expect(Object.fromEntries(need)).toEqual({ [H]: 15, [S]: 4.8 });
  });
});
