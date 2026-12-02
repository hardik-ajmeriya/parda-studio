import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { Logo } from '../components/Logo';
import { Chat } from '../components/Icons';
import { DEMO, SITE, whatsappLink } from '../config/site';
import { DemoBanner } from '../components/DemoBanner';

const links = [
  ['/curtains', 'Curtains'], ['/curtains?type=sheer', 'Sheers'], ['/curtains?type=blinds', 'Blinds'],
  ['/fabrics', 'Fabrics'], ['/studio', 'Design & Quote'], ['/#stylist', 'AI Stylist'], ['/visit', 'Visit'],
] as const;

export function SiteLayout() {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname, loc.search, loc.hash]);
  // Hash links (e.g. /#stylist) scroll to the section after the page renders.
  useEffect(() => {
    if (loc.hash) requestAnimationFrame(() => document.getElementById(loc.hash.slice(1))?.scrollIntoView());
    else window.scrollTo(0, 0);
  }, [loc.pathname, loc.hash]);

  return (
    <div className="site">
      <DemoBanner />
      <header className={`gnav${open ? ' open' : ''}`}>
        <div className="gnav-inner">
          <Link to="/" className="brand"><Logo />{SITE.name}</Link>
          <nav aria-label="Main">
            {links.map(([to, label]) => to.includes('#') || to.includes('?')
              ? <Link key={to} to={to}>{label}</Link>
              : <NavLink key={to} to={to} end>{label}</NavLink>)}
          </nav>
          <a href={whatsappLink()} aria-label="Chat on WhatsApp" className="gnav-icon"><Chat /></a>
          <button type="button" className="menu-btn" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 9h16M4 15h16" />}
            </svg>
          </button>
        </div>
      </header>
      <main><Outlet /></main>
      <footer className="footer">
        <div className="wrap">
          <p className="fine">Prices shown are estimates from {SITE.name}’s price list and include stitching and fitting where stated. The final price is confirmed after the free measurement visit. AI suggestions are a guide; our team confirms every order.</p>
          <div className="footer-cols">
            <nav aria-label="Shop"><div><b>Shop</b><Link to="/curtains">Curtains</Link><Link to="/curtains?type=sheer">Sheers</Link><Link to="/curtains?type=blinds">Blinds</Link><Link to="/fabrics">Fabrics</Link></div></nav>
            <nav aria-label="Services"><div><b>Services</b><Link to="/studio">Design &amp; Quote</Link><Link to="/#stylist">AI stylist</Link><Link to="/visit">Free measurement</Link><Link to="/visit">Fitting</Link></div></nav>
            <nav aria-label="Help"><div><b>Help</b><Link to="/visit">How to measure</Link><a href={whatsappLink('Hi, I want to check my order.')}>Track my order</a><Link to="/#visit">Questions</Link><Link to="/visit">Care guide</Link></div></nav>
            <div><b>Visit</b><span>{SITE.address}</span><span>{SITE.hours}</span><span>Call / WhatsApp {SITE.phone}</span></div>
          </div>
          <div className="footer-bottom"><span>Copyright © {new Date().getFullYear()} {SITE.name}.</span><Link to="/visit">Privacy</Link><Link to="/visit">Terms</Link><Link to="/#stylist">How AI is used</Link><span>India</span>{DEMO && <a href={SITE.builtBy.url} target="_blank" rel="noreferrer">Demo built by {SITE.builtBy.name}</a>}</div>
          <div className="wordmark" aria-hidden="true"><div>{SITE.name}</div></div>
        </div>
      </footer>
    </div>
  );
}
