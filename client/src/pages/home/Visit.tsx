import { Link } from 'react-router';
import { SITE, telLink, whatsappLink } from '../../config/site';
import { photo } from '../../lib/photos';

const FAQ = [
  ['Is the online price final?', 'It’s an estimate from the shop’s price list. The final price is confirmed after the free visit.'],
  ['How long does stitching take?', `About ${SITE.stitchDays} days after you confirm the quote.`],
  ['Can I see samples at home?', 'Yes, we bring real samples to the free visit.'],
];

export function Visit() {
  return (
    <section id="visit" className="sec sec-grey" aria-labelledby="visit-title">
      <div className="wrap visit-grid">
        <div className="visit-photo">
          <img src={photo('room-blue-sheer')} alt="Blue sheer by a window with cushions" loading="lazy" />
          <span className="card-shade card-shade-tall" aria-hidden="true" />
          <div className="visit-text">
            <span className="eyebrow-num eyebrow-light"><span>08</span> · Visit</span>
            <h2 id="visit-title">Let’s dress your windows.</h2>
            <div className="row">
              <Link to="/visit" className="pill pill-lg pill-white">Book a free visit</Link>
              <Link to="/studio" className="pill pill-lg pill-ghost">Get instant quote</Link>
            </div>
          </div>
        </div>
        <div className="visit-side">
          <div className="card">
            <b className="card-title">Visit the showroom</b>
            <span className="muted">{SITE.address}</span>
            <span className="muted">{SITE.hours}</span>
            <div className="row gap-10">
              <a href={telLink()} className="pill pill-grey">Call {SITE.phone}</a>
              <a href={whatsappLink()} className="pill pill-grey">WhatsApp</a>
              <a href={SITE.mapsUrl || '/visit'} className="pill pill-grey" target={SITE.mapsUrl ? '_blank' : undefined} rel="noreferrer">Directions</a>
            </div>
          </div>
          <div className="card faq">
            {FAQ.map(([q, a]) => (
              <details key={q}><summary>{q}<span aria-hidden="true">+</span></summary><p className="muted">{a}</p></details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
