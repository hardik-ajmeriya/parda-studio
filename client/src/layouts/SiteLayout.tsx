import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { Logo } from '../components/Logo';
import { Chat } from '../components/Icons';
import { DEMO, SITE, whatsappLink } from '../config/site';
import { DemoBanner } from '../components/DemoBanner';
import { photo } from '../lib/photos';
import { useMotion } from '../lib/useMotion';

// "Shop" dropdown: three product types with a photo, plus quick links.
const SHOP = [
  { to: '/curtains?view=curtain', title: 'Curtains', sub: 'Linen, plain, dim-out and blackout', img: 'room-gold-living' },
  { to: '/curtains?type=sheer', title: 'Sheers', sub: 'Soft daylight with privacy', img: 'room-blue-sheer' },
  { to: '/curtains?type=blinds', title: 'Blinds', sub: 'Roller and zebra, made to size', img: 'room-arch-window' },
] as const;
const SHOP_MORE = [['/curtains', 'All fabrics'], ['/curtains#compare', 'Compare qualities'], ['/visit', 'Free measurement visit']] as const;
const LINKS = [['/studio', 'Design & Quote'], ['/#stylist', 'AI Stylist'], ['/visit', 'Book a visit']] as const;

const Caret = () => (
  <svg aria-hidden="true" width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 4.5 6 7.5 9 4.5" /></svg>
);

export function SiteLayout() {
  const [open, setOpen] = useState(false); // mobile menu
  const [shop, setShop] = useState(false); // desktop dropdown
  const shopRef = useRef<HTMLDivElement>(null);
  const loc = useLocation();
  useEffect(() => { setOpen(false); setShop(false); }, [loc.pathname, loc.search, loc.hash]);
  // Hash links (e.g. /#stylist) scroll to the section after the page renders.
  useEffect(() => {
    if (loc.hash) requestAnimationFrame(() => document.getElementById(loc.hash.slice(1))?.scrollIntoView());
    else window.scrollTo({ top: 0, behavior: 'instant' }); // new page starts at the top without a smooth scroll
  }, [loc.pathname, loc.hash]);
  useMotion(loc.pathname);
  // Close the dropdown on outside click or Escape.
  useEffect(() => {
    if (!shop && !open) return;
    const onDown = (e: MouseEvent) => { if (shop && !shopRef.current?.contains(e.target as Node)) setShop(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setShop(false); setOpen(false); } };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [shop, open]);
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : ''; return () => { document.body.style.overflow = ''; }; }, [open]);
  const onShopPage = loc.pathname.startsWith('/curtains') || loc.pathname.startsWith('/fabrics');

  return (
    <div className="site">
      <DemoBanner />
      <header className={`nav${open ? ' open' : ''}`}>
        <div className="nav-inner">
          <Link to="/" className="nav-brand" aria-label={`${SITE.name} home`}><Logo /><span>{SITE.name}</span></Link>

          <nav className="nav-links" aria-label="Main">
            <div className={`nav-drop${shop ? ' is-open' : ''}`} ref={shopRef} onMouseEnter={() => setShop(true)} onMouseLeave={() => setShop(false)}>
              <button type="button" className={`nav-link${onShopPage ? ' active' : ''}`} aria-expanded={shop} aria-controls="shop-menu" onClick={() => setShop((v) => !v)}>
                Shop <Caret />
              </button>
              <div id="shop-menu" className="nav-panel" hidden={!shop}>
                <div className="nav-panel-cards">
                  {SHOP.map((s) => (
                    <Link key={s.title} to={s.to} className="nav-card">
                      <img src={photo(s.img)} alt="" loading="lazy" />
                      <b>{s.title}</b><span>{s.sub}</span>
                    </Link>
                  ))}
                </div>
                <div className="nav-panel-more">
                  <span className="nav-panel-title">Explore</span>
                  {SHOP_MORE.map(([to, l]) => <Link key={l} to={to}>{l}</Link>)}
                </div>
              </div>
            </div>
            {LINKS.map(([to, l]) => to.includes('#')
              ? <Link key={to} to={to} className="nav-link">{l}</Link>
              : <NavLink key={to} to={to} className="nav-link" end>{l}</NavLink>)}
          </nav>

          <div className="nav-actions">
            <a href={whatsappLink()} className="nav-icon" aria-label="Chat on WhatsApp" target="_blank" rel="noreferrer"><Chat /></a>
            <Link to="/studio" className="pill pill-nav">Get a quote</Link>
            <button type="button" className="nav-menu-btn" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen((v) => !v)}>
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 8h16M4 16h16" />}
              </svg>
            </button>
          </div>
        </div>

        <div id="mobile-menu" className="nav-mobile" hidden={!open}>
          <span className="nav-panel-title">Shop</span>
          <div className="nav-mobile-cards">
            {SHOP.map((s) => <Link key={s.title} to={s.to} className="nav-card"><img src={photo(s.img)} alt="" loading="lazy" /><b>{s.title}</b></Link>)}
          </div>
          <Link to="/curtains" className="nav-mobile-link">All fabrics</Link>
          {LINKS.map(([to, l]) => <Link key={to} to={to} className="nav-mobile-link">{l}</Link>)}
          <div className="nav-mobile-cta">
            <Link to="/studio" className="pill pill-lg">Get a quote</Link>
            <a href={whatsappLink()} className="pill pill-lg pill-grey" target="_blank" rel="noreferrer">WhatsApp us</a>
          </div>
        </div>
      </header>

      <main><Outlet /></main>

      <footer className="footer">
        <div className="wrap">
          <div className="ft-top">
            <div className="ft-brand">
              <Link to="/" className="nav-brand"><Logo /><span>{SITE.name}</span></Link>
              <p className="ft-tagline">Made-to-measure curtains, sheers and blinds.</p>
              <p className="ft-text">Design online, see every price line by line, and let our team measure, stitch and fit. Anywhere in {SITE.city}.</p>
              <div className="ft-cta">
                <Link to="/studio" className="pill">Get a quote</Link>
                <Link to="/visit" className="pill pill-grey">Book a free visit</Link>
              </div>
            </div>
            <nav className="ft-col" aria-label="Shop">
              <h3>Shop</h3><p className="ft-sub">Fabrics by type</p>
              <Link to="/curtains?view=curtain">Curtains</Link><Link to="/curtains?type=sheer">Sheers</Link><Link to="/curtains?type=blinds">Blinds</Link><Link to="/curtains">All fabrics</Link>
            </nav>
            <nav className="ft-col" aria-label="Services">
              <h3>Services</h3><p className="ft-sub">From design to fitting</p>
              <Link to="/studio">Design &amp; Quote</Link><Link to="/#stylist">AI stylist</Link><Link to="/visit">Free measurement</Link><Link to="/visit">Stitching and fitting</Link>
            </nav>
            <nav className="ft-col" aria-label="Help">
              <h3>Help</h3><p className="ft-sub">Before and after you order</p>
              <Link to="/visit">How to measure</Link><a href={whatsappLink('Hi, I want to check my order.')} target="_blank" rel="noreferrer">Track my order</a><Link to="/#visit">Questions</Link><Link to="/visit">Care guide</Link>
            </nav>
            <div className="ft-col">
              <h3>Visit us</h3><p className="ft-sub">Showroom</p>
              <span>{SITE.address}</span><span>{SITE.hours}</span><span>Call or WhatsApp {SITE.phone}</span>
            </div>
          </div>
          <p className="ft-fine">Prices on this site are estimates from {SITE.name}’s price list and include stitching and fitting where stated. The final price is confirmed after the free measurement visit. AI suggestions are a guide; our team confirms every order.</p>
          <div className="ft-bottom">
            <span>© {new Date().getFullYear()} {SITE.name}</span>
            <nav aria-label="Legal"><Link to="/visit">Privacy</Link><Link to="/visit">Terms</Link><Link to="/#stylist">How AI is used</Link></nav>
            {DEMO && <a className="ft-credit" href={SITE.builtBy.url} target="_blank" rel="noreferrer">Demo built by {SITE.builtBy.name}</a>}
          </div>
        </div>
        <div className="wordmark" aria-hidden="true"><div>{SITE.name}</div></div>
      </footer>
    </div>
  );
}
