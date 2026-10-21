import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { photo } from '../../lib/photos';
import { rupees } from '../../lib/format';
import { useCatalog } from '../../lib/catalog';
import { useEstimate, type EstimateWindow } from '../../hooks/useEstimate';

type Product = 'curtain_sheer' | 'curtain' | 'sheer' | 'blinds';
type Quality = 'standard' | 'economy' | 'premium';
const PRODUCTS: [Product, string][] = [['curtain_sheer', 'curtain + sheer'], ['curtain', 'curtains'], ['sheer', 'sheers'], ['blinds', 'blinds']];
const QUALITIES: [Quality, string][] = [['standard', 'Standard'], ['economy', 'Economy'], ['premium', 'Premium']];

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
      <img className="hero-img" src={photo('hero-sheer-velvet')} alt="Deep brown curtain beside a sunlit sheer" fetchPriority="high" />
      <span className="hero-shade" aria-hidden="true" />
      <div className="hero-inner">
        <p className="hero-eyebrow">Curtains, sheers and blinds · Rajkot</p>
        <h1>Made for your window.</h1>
        <p className="hero-lead">Choose from hundreds of real fabrics, see the price in seconds, and let us measure, stitch and fit.</p>
        <div className="row">
          <Link to="/studio" className="pill pill-lg">Get instant quote</Link>
          <Link to="/visit" className="pill pill-lg pill-ghost">Book a free visit</Link>
        </div>
      </div>

      <div className="hero-tag" aria-hidden="true">
        <span className="hero-dot" />
        <span className="glass hero-label"><img src={photo('sheer-closeup')} alt="" /><span><b>Linen sheer</b><span>Lets light in</span></span></span>
      </div>

      <form className="quick-price glass" aria-label="Quick price" onSubmit={(e) => e.preventDefault()}>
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
    </section>
  );
}
