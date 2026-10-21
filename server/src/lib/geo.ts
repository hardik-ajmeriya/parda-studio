// Rough centre points of common Rajkot areas, only used to put visits in a sensible driving order.
// APPROXIMATE: replace with real map geocoding (address → lat/lng) before relying on distances.
export const RAJKOT_AREAS: Record<string, [number, number]> = {
  'kalawad road': [22.285, 70.770],
  'university road': [22.290, 70.775],
  'raiya road': [22.300, 70.780],
  '150 feet ring road': [22.280, 70.772],
  'mavdi': [22.262, 70.790],
  'yagnik road': [22.296, 70.795],
  'amin marg': [22.285, 70.790],
  'kotecha chowk': [22.290, 70.782],
  'indira circle': [22.291, 70.778],
  'gondal road': [22.270, 70.810],
  'morbi road': [22.330, 70.820],
  'jamnagar road': [22.320, 70.780],
};
export const SHOP_POINT: [number, number] = [22.3039, 70.8022]; // Rajkot centre until the shop sets its location

const norm = (s: string) => s.toLowerCase().replace(/\b(ft|feet)\b/g, 'feet').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
export function areaPoint(area?: string | null): [number, number] | null {
  if (!area) return null;
  const a = norm(area);
  const hit = Object.keys(RAJKOT_AREAS).find((k) => a.includes(norm(k)) || norm(k).includes(a));
  return hit ? RAJKOT_AREAS[hit] : null;
}

/** Road distance estimate in km: straight-line × 1.3. */
export function km(a: [number, number], b: [number, number]): number {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad, dLng = (b[1] - a[1]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h)) * 1.3;
}
