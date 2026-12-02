import { Link } from 'react-router';
import { DEMO, SITE } from '../config/site';

// Thin strip on every customer page: tells visitors this is a portfolio demo and how to try the admin.
export function DemoBanner() {
  if (!DEMO) return null;
  return (
    <div className="demo-banner" role="note">
      <span><b>Portfolio demo</b> · fictional shop, sample data</span>
      <Link to="/admin/login">Try the shop admin →</Link>
      <a href={SITE.builtBy.url} target="_blank" rel="noreferrer">Built by {SITE.builtBy.name}</a>
    </div>
  );
}
