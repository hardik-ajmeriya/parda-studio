import { describe, expect, it } from 'vitest';
import { planRoute } from './route-plan.js';

const s = (id: string, area: string, slot: string, startTime?: string) => ({ _id: id, type: 'measure', slot, startTime, customer: { name: id }, address: { area } });

describe('planRoute', () => {
  it('keeps morning before evening even if evening is closer', () => {
    const r = planRoute([s('eve', 'Yagnik Road', 'evening'), s('morn', 'Mavdi', 'morning')]);
    expect(r.stops.map((x) => x._id)).toEqual(['morn', 'eve']);
  });

  it('reorders inside a slot to the nearest next stop and reports time saved', () => {
    // From the centre: Morbi Road (north) is far, Yagnik Road is close, Kalawad Road is west.
    const r = planRoute([s('a', 'Morbi Road', 'morning', '10:00'), s('b', 'Kalawad Road', 'morning', '10:30'), s('c', 'Yagnik Road', 'morning', '11:00')]);
    expect(r.stops[0]._id).toBe('c');
    expect(r.minutesSaved).toBeGreaterThan(0);
    expect(r.changed).toBe(true);
  });

  it('puts unknown areas last in their slot', () => {
    const r = planRoute([s('x', 'Somewhere new', 'morning'), s('y', 'Mavdi', 'morning')]);
    expect(r.stops.map((v) => v._id)).toEqual(['y', 'x']);
    expect(r.unknownAreas).toEqual(['Somewhere new']);
  });
});
