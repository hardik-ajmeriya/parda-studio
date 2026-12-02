import { SectionHead } from '../../components/SectionHead';
import { photo } from '../../lib/photos';
import { DEMO, SITE } from '../../config/site';

export function Homes() {
  const [big, small] = SITE.reviews;
  return (
    <section id="homes" className="sec" aria-labelledby="homes-title">
      <div className="wrap stack">
        <SectionHead id="homes-title" num="07" label="Homes" title="Finished rooms. Happy homes."
          right={<span className="muted"><b className="ink">{SITE.rating}</b> on Google · {SITE.reviewCount} reviews{DEMO ? ' (sample)' : ''}</span>} />
        <div className="homes-grid">
          <figure className="homes-a">
            <img src={photo('room-sofa-tassel')} alt="Living room with oat curtain and tassel tie-back" loading="lazy" />
            {big && <figcaption className="glass"><q>{big.text}</q><span>{big.name} · {big.area}{big.room ? ` · ${big.room}` : ''}</span></figcaption>}
          </figure>
          <figure><img src={photo('room-teal-chair')} alt="Teal and sand curtains with a lounge chair" loading="lazy" /></figure>
          <figure><img src={photo('plaid-chair')} alt="Checked curtain with a white armchair" loading="lazy" /></figure>
          <figure><img src={photo('room-mirror')} alt="Sheer curtains in a room with a round mirror" loading="lazy" /></figure>
          {small && <div className="review-card"><span aria-label="5 stars">★★★★★</span><q>{small.text}</q><span className="muted">{small.name} · {small.area}</span></div>}
        </div>
        <p className="fine">{DEMO ? 'This is a portfolio demo: the rating, reviews and photos are samples.' : 'Photos here are sample fabric photos until the shop’s own project photos are added.'}</p>
      </div>
    </section>
  );
}
