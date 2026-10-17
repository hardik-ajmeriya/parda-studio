import { NavLink, Outlet } from 'react-router';
import { Logo } from '../components/Logo';

const links = [
  ['/curtains', 'Curtains'],
  ['/curtains?type=sheer', 'Sheers'],
  ['/curtains?type=blinds', 'Blinds'],
  ['/studio', 'Design & Quote'],
  ['/#stylist', 'AI Stylist'],
  ['/visit', 'Visit'],
] as const;

export function SiteLayout() {
  return (
    <div className="site">
      <header className="gnav">
        <div className="gnav-inner">
          <NavLink to="/" className="brand"><Logo />Parda Studio</NavLink>
          <nav aria-label="Main">
            {links.map(([to, label]) => to.includes('#') ? <a key={to} href={to}>{label}</a> : <NavLink key={to} to={to} end>{label}</NavLink>)}
          </nav>
          <NavLink to="/visit" className="pill pill-small">Free visit</NavLink>
        </div>
      </header>
      <main><Outlet /></main>
      <footer className="footer">
        <div className="wrap">
          <p className="fine">Prices shown are estimates from Parda Studio’s price list and include stitching and fitting where stated. The final price is confirmed after the free measurement visit. AI suggestions are a guide; our team confirms every order.</p>
          <div className="footer-bottom"><span>Copyright © {new Date().getFullYear()} Parda Studio.</span><span>Rajkot, India</span></div>
          <div className="wordmark" aria-hidden="true">Parda Studio</div>
        </div>
      </footer>
    </div>
  );
}
