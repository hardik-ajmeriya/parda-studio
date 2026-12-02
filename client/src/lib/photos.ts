// Local photo files in /public/images. Fabric photos uploaded by the shop (/uploads/...) win over these.
export const photo = (name: string) => `/images/photos/${name}.webp`;
export const swatch = (colour: string) => `/images/swatches/${colour.toLowerCase()}.webp`;

export const SWATCHES = ['Ivory', 'Sand', 'Honey', 'Stone', 'Walnut', 'Olive', 'Teal', 'Denim', 'Navy', 'Rose', 'Rust', 'Graphite'];

const BY_SLUG: Record<string, string> = {
  'honey-linen': 'room-gold-living', 'sand-slub': 'room-sofa-tassel', 'stone-weave': 'room-grey-chair',
  'olive-linen': 'fab-stack-neutral', 'denim-weave': 'fab-stack-colour', 'walnut-plain': 'fab-beige-swirl',
  'teal-plain': 'room-teal-chair', 'rose-blackout': 'pink-blue', 'graphite-dim-out': 'fab-grey-herring',
  'ivory-sheer': 'sheer-closeup', 'mist-sheer': 'room-mirror', 'sky-sheer': 'room-blue-sheer',
  'grey-roller-blind': 'room-arch-window',
  'cream-jacquard': 'fab-cream-swirl', 'rust-velvet': 'hero-sheer-velvet', 'charcoal-herringbone': 'plaid-chair',
  'white-zebra-blind': 'room-white-chair', 'blackout-lining': 'sheer-window-floor',
};

interface PhotoFabric { slug: string; images?: { url: string }[]; colours?: { name: string }[] }
export function fabricPhoto(f: PhotoFabric): string {
  const uploaded = f.images?.find((i) => i.url.startsWith('/uploads/'));
  if (uploaded) return uploaded.url;
  if (BY_SLUG[f.slug]) return photo(BY_SLUG[f.slug]);
  const c = f.colours?.[0]?.name;
  return c && SWATCHES.includes(c) ? swatch(c) : photo('fab-stack-neutral');
}
