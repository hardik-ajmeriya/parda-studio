import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { photo } from '../../lib/photos';
import { rupees } from '../../lib/format';
import { useCatalog } from '../../lib/catalog';
import { useEstimate, type EstimateWindow } from '../../hooks/useEstimate';

type Product = 'curtain_sheer' | 'curtain' | 'sheer' | 'blinds';
type Quality = 'standard' | 'economy' | 'premium';
const PRODUCTS: [Product, string][] = [['curtain_sheer', 'curtain + sheer'], ['curtain', 'curtains'], ['sheer', 'sheers'], ['blinds', 'blinds']];
const QUALITIES: [Quality, string][] = [['standard', 'Standard'], ['economy', 'Economy'], ['premium', 'Premium']];
const SLIDES = [
  { img: 'room-gold-living', fabric: 'Honey linen', slug: 'honey-linen', room: 'Living room', note: 'Linen look that softens daylight' },
  { img: 'room-blue-sheer', fabric: 'Sky sheer', slug: 'sky-sheer', room: 'Lounge', note: 'Sheer for daylight with privacy' },
  { img: 'room-grey-chair', fabric: 'Stone weave', slug: 'stone-weave', room: 'Reading corner', note: 'Dim-out that keeps rooms cool' },
  { img: 'sheer-border-room', fabric: 'Ivory sheer', slug: 'ivory-sheer', room: 'Bedroom', note: 'Soft morning light, all day' },
] as const;
const SLIDE_MS = 6000;

export function Hero() {
  const cat = useCatalog();
  const [width, setWidth] = useState('180');
  const [height, setHeight] = useState('210');
  const [product, setProduct] = useState<Product>('curtain_sheer');
  const [quality, setQuality] = useState<Quality>('standard');

  const w = Number(width), h = Number(height);
  const sizeOk = w >= 30 && w <= 1200 && h >= 30 && h <= 600;

  // Pick a typical fabric for the chosen quality so the sentence gets a real price.
  const windows = useMemo<EstimateWindow[] | null>(() => {
    if (!cat.ready || !sizeOk) return null;
    const byQ = <T extends { quality: string }>(list: T[]) => list.find((f) => f.quality === quality) ?? list[0];
    const curtain = byQ(cat.curtain.filter((f) => f.lightControl === 'filtering' || f.lightControl === 'dimout'));
    const sheer = byQ(cat.sheer);
    const blind = cat.blind[0];
    const main = product === 'blinds' ? blind : product === 'sheer' ? sheer : curtain;
    if (!main || (product === 'curtain_sheer' && !sheer)) return null;
    return [{ room: 'Window', product, fabricId: main._id, sheerFabricId: product === 'curtain_sheer' ? sheer?._id : undefined,
      style: 'pinch_pleat', lining: product === 'sheer' || product === 'blinds' ? 'none' : 'standard', hardware: 'track', widthCm: w, heightCm: h }];
  }, [cat, product, quality, w, h, sizeOk]);
  const { result, loading } = useEstimate(windows);

  const studioUrl = `/studio?w=${w || ''}&h=${h || ''}&product=${product}&quality=${quality}`;
  const priceText = !sizeOk ? 'Check size' : cat.error ? 'Ask us' : result ? rupees(result.total) : '₹ …';

  return (
    <section className="hero" aria-label="Introduction">
      <div className="wrap hero-grid">
        <div className="hero-copy">
          <p className="hero-eyebrow">Made-to-measure curtains · Rajkot</p>
          <h1>Curtains made for your window.</h1>
          <p className="hero-lead">Pick from real fabrics, see the full price in seconds, and let us measure, stitch and fit.</p>
          <div className="hero-actions">
            <Link to="/studio" className="pill pill-lg">Get instant quote</Link>
            <Link to="/visit" className="pill pill-lg pill-grey">Book a free visit</Link>
          </div>
          <ul className="hero-proof">
            <li><Check /> Free measurement at home</li>
            <li><Check /> Every price shown line by line</li>
            <li><Check /> Stitched and fitted in about 5 days</li>
          </ul>
        </div>
        <HeroCarousel prices={Object.fromEntries([...cat.curtain, ...cat.sheer].map((f) => [f.slug, f.pricePerMetre ?? 0]))} />
      </div>

      <div className="wrap">
      <form className="quick-price" aria-label="Quick price" onSubmit={(e) => e.preventDefault()}>
        <span className="qp-label">Quick price</span>
        <p className="qp-sentence">
          My window is{' '}
          <input aria-label="Width in centimetres" value={width} inputMode="decimal" maxLength={4} style={{ width: `${Math.max(2, width.length) + 0.6}ch` }}
            onChange={(e) => setWidth(e.target.value.replace(/[^\d]/g, ''))} />
          {' × '}
          <input aria-label="Height in centimetres" value={height} inputMode="decimal" maxLength={3} style={{ width: `${Math.max(2, height.length) + 0.6}ch` }}
            onChange={(e) => setHeight(e.target.value.replace(/[^\d]/g, ''))} />
          {' cm. I want '}
          <select aria-label="Product" value={product} onChange={(e) => setProduct(e.target.value as Product)}>
            {PRODUCTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          {product !== 'blinds' && (<>{' in '}
            <select aria-label="Quality" value={quality} onChange={(e) => setQuality(e.target.value as Quality)}>
              {QUALITIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select></>)}
          .
        </p>
        <span className="qp-price" aria-live="polite">
          <span>Estimate, stitched and fitted</span>
          <b className={loading ? 'is-loading' : ''}>{priceText}</b>
        </span>
        <Link to={studioUrl} className="qp-cta">See full quote</Link>
      </form>
      </div>
    </section>
  );
}

const Check = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5 10 17 19 7.5" /></svg>
);
const Arrow = ({ dir }: { dir: 'left' | 'right' }) => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={dir === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} /></svg>
);

/** Room photos that fade from one to the next. Pauses on hover, focus and when motion is reduced. */
function HeroCarousel({ prices }: { prices: Record<string, number> }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = useRef(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const go = useCallback((n: number) => setI((n + SLIDES.length) % SLIDES.length), []);
  useEffect(() => {
    if (paused || reduced.current) return;
    const t = setTimeout(() => go(i + 1), SLIDE_MS);
    return () => clearTimeout(t);
  }, [i, paused, go]);
  const startX = useRef<number | null>(null);
  const s = SLIDES[i];
  return (
    <div className="hero-media" role="region" aria-roledescription="carousel" aria-label="Rooms with our fabrics"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
      onPointerDown={(e) => { startX.current = e.clientX; }}
      onPointerUp={(e) => { if (startX.current === null) return; const dx = e.clientX - startX.current; if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1)); startX.current = null; }}>
      {SLIDES.map((sl, n) => (
        <img key={sl.img} className={`hero-slide${n === i ? ' is-active' : ''}`} src={photo(sl.img)} alt={n === i ? `${sl.fabric} curtains in a ${sl.room.toLowerCase()}` : ''}
          aria-hidden={n !== i} fetchPriority={n === 0 ? 'high' : 'low'} loading={n === 0 ? 'eager' : 'lazy'} draggable={false} />
      ))}
      <span className="hero-media-shade" aria-hidden="true" />
      <Link to={`/fabrics/${s.slug}`} className="hero-caption" aria-live="polite">
        <span className="hero-caption-room">{s.room}</span>
        <b>{s.fabric}</b>
        <span>{s.note}{prices[s.slug] ? ` · ${rupees(prices[s.slug])}/m` : ''}</span>
      </Link>
      <div className="hero-controls">
        <div className="hero-dots" role="group" aria-label="Choose a photo">
          {SLIDES.map((sl, n) => <button key={sl.img} type="button" aria-label={`Photo ${n + 1} of ${SLIDES.length}: ${sl.fabric}`} aria-current={n === i} onClick={() => go(n)}><span style={n === i && !paused && !reduced.current ? { animationDuration: `${SLIDE_MS}ms` } : undefined} /></button>)}
        </div>
        <button type="button" className="hero-arrow" aria-label="Previous photo" onClick={() => go(i - 1)}><Arrow dir="left" /></button>
        <button type="button" className="hero-arrow" aria-label="Next photo" onClick={() => go(i + 1)}><Arrow dir="right" /></button>
      </div>
    </div>
  );
}
