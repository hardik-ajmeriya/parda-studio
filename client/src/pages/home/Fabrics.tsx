import { Link } from 'react-router';
import { SectionHead } from '../../components/SectionHead';
import { Chevron } from '../../components/Icons';
import { photo, swatch, SWATCHES } from '../../lib/photos';
import { minPrice, useCatalog } from '../../lib/catalog';
import { rupees } from '../../lib/format';

export function Fabrics() {
  const cat = useCatalog();
  const from = (n: number | null) => (n == null ? '' : `From ${rupees(n)}/m`);
  const plain = minPrice(cat.curtain, (f) => f.type === 'plain');
  const linen = minPrice(cat.curtain, (f) => f.type === 'linen_look');
  const dim = minPrice(cat.curtain, (f) => f.lightControl === 'dimout' || f.lightControl === 'blackout');
  const sheer = minPrice(cat.sheer);

  return (
    <section id="fabrics" className="sec sec-grey" aria-labelledby="fabrics-title">
      <div className="wrap stack">
        <SectionHead id="fabrics-title" num="02" label="Fabrics" title="A fabric library you can almost touch."
          right={<Link to="/curtains" className="more">Browse all fabrics<Chevron /></Link>} />
        <div className="fab-grid">
          <Link to="/curtains?type=plain" className="tile tile-photo fab-a">
            <img src={photo('fab-stack-colour')} alt="Folded fabrics in teal, sand and blush" loading="lazy" />
            <span className="card-shade" aria-hidden="true" />
            <span className="tile-text tile-text-lg"><b>Plain textures in 30+ colours.</b><span>Soft, matte and easy to live with. {from(plain)}</span></span>
          </Link>
          <Link to="/curtains?type=linen_look" className="tile fab-b">
            <img src={photo('fab-stack-neutral')} alt="Linen-look fabrics folded" loading="lazy" />
            <span className="tile-side"><span className="muted-label">Linen look</span><b>Natural slub, clean drape.</b><span className="muted">Neutrals and herringbone for living rooms.</span><span className="tile-price">{from(linen)}</span></span>
          </Link>
          <Link to="/curtains?light=dimout" className="tile tile-photo fab-c">
            <img src={photo('fab-grey-herring')} alt="Grey herringbone fabric swirl" loading="lazy" />
            <span className="card-shade" aria-hidden="true" />
            <span className="tile-text"><b>Dim-out and blackout</b><span>{from(dim) || 'Keeps rooms cool'}</span></span>
          </Link>
          <Link to="/curtains?type=sheer" className="tile tile-photo fab-d">
            <img src={photo('sheer-closeup')} alt="Linen sheer with sunlight" loading="lazy" />
            <span className="card-shade" aria-hidden="true" />
            <span className="tile-text"><b>Sheers</b><span>Soft daylight · {from(sheer) || 'Many weaves'}</span></span>
          </Link>
        </div>
        <div className="colour-bar">
          <div><b>Shop by colour</b><span className="muted">Real fabric photos. Tap one to see what we have.</span></div>
          <div className="swatches">
            {SWATCHES.map((c) => (
              <Link key={c} to={`/curtains?colour=${c}`} className="swatch-link"><img src={swatch(c)} alt="" loading="lazy" />{c}</Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
