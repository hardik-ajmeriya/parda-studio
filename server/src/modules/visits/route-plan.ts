import { areaPoint, km, SHOP_POINT } from '../../lib/geo.js';

export interface Stop { _id: unknown; type: string; slot?: string | null; startTime?: string | null; customer: { name: string }; address?: { area?: string | null } | null }
const SLOT_ORDER = ['morning', 'afternoon', 'evening'];
const AVG_KMH = 20; // city traffic

/** Slot of a stop: from its time if set, else its booked slot. */
export function slotOf(s: Stop): string {
  if (s.startTime) { const h = Number(s.startTime.slice(0, 2)); return h < 12 ? 'morning' : h < 16 ? 'afternoon' : 'evening'; }
  return s.slot ?? 'afternoon';
}

function routeKm(points: [number, number][], start: [number, number]) {
  let d = 0, at = start;
  for (const p of points) { d += km(at, p); at = p; }
  return d;
}

/**
 * Keeps morning → afternoon → evening, and inside each part of the day visits the nearest next stop.
 * Stops with an unknown area stay in their slot, at the end, in booked order.
 */
export function planRoute<T extends Stop>(stops: T[], start: [number, number] = SHOP_POINT) {
  const booked = [...stops].sort((a, b) => SLOT_ORDER.indexOf(slotOf(a)) - SLOT_ORDER.indexOf(slotOf(b)) || (a.startTime ?? '99').localeCompare(b.startTime ?? '99'));
  const ordered: T[] = [];
  let at = start;
  for (const slot of SLOT_ORDER) {
    const group = booked.filter((s) => slotOf(s) === slot);
    const known = group.filter((s) => areaPoint(s.address?.area));
    const unknown = group.filter((s) => !areaPoint(s.address?.area));
    while (known.length) {
      let best = 0;
      known.forEach((s, i) => { if (km(at, areaPoint(s.address?.area)!) < km(at, areaPoint(known[best].address?.area)!)) best = i; });
      const [next] = known.splice(best, 1);
      ordered.push(next);
      at = areaPoint(next.address?.area)!;
    }
    ordered.push(...unknown);
  }
  const pts = (list: T[]) => list.map((s) => areaPoint(s.address?.area)).filter(Boolean) as [number, number][];
  const before = routeKm(pts(booked), start), after = routeKm(pts(ordered), start);
  const minutesSaved = Math.max(0, Math.round(((before - after) / AVG_KMH) * 60));
  const unknownAreas = stops.filter((s) => !areaPoint(s.address?.area)).map((s) => s.address?.area || '(no area)');
  return { stops: ordered, km: Math.round(after * 10) / 10, minutesSaved, unknownAreas, changed: ordered.some((s, i) => s !== booked[i]) };
}
