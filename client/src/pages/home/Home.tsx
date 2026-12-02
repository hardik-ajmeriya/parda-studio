import { useEffect } from 'react';
import { Link } from 'react-router';
import { Hero } from './Hero';
import { Rooms } from './Rooms';
import { Fabrics } from './Fabrics';
import { StudioPromo } from './StudioPromo';
import { Light } from './Light';
import { Stylist } from './Stylist';
import { HowItWorks } from './HowItWorks';
import { Homes } from './Homes';
import { Visit } from './Visit';
import { DEMO, SITE } from '../../config/site';
import '../../styles/home.css';

const CHAPTERS = [['rooms', 'Rooms'], ['fabrics', 'Fabrics'], ['studio', 'Studio'], ['light', 'Light'], ['stylist', 'AI Stylist'], ['homes', 'Homes']];

export function Home() {
  useEffect(() => { document.title = `${SITE.name} · Made-to-measure curtains in ${SITE.city}`; }, []);
  return (
    <>
      <div className="subbar">
        <div className="subbar-inner">
          <b>Made to measure</b>
          <nav aria-label="On this page">{CHAPTERS.map(([id, l]) => <a key={id} href={`#${id}`}>{l}</a>)}</nav>
          <Link to="/studio" className="pill pill-small">Get quote</Link>
        </div>
      </div>
      <Hero />
      <section className="trust" aria-label="Why customers trust us">
        <div className="wrap trust-grid">
          {[[SITE.rating, <>Google rating<br />{SITE.reviewCount} reviews{DEMO ? ' (sample)' : ''}</>], [SITE.fabricsInStore, <>Fabrics and<br />colours in store</>],
            ['Free', <>Measurement visit<br />with real samples</>], [`${SITE.stitchDays} days`, <>Stitched to your<br />exact size</>],
            ['₹/m', <>Every price shown,<br />line by line</>]].map(([big, small], i) => (
            <div key={i}><b>{big}</b><span>{small}</span></div>
          ))}
        </div>
      </section>
      <Rooms />
      <Fabrics />
      <StudioPromo />
      <Light />
      <Stylist />
      <HowItWorks />
      <Homes />
      <Visit />
    </>
  );
}
