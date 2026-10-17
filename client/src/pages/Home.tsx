import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../lib/api';

// Placeholder home: the full v3 design is built in the next client step.
export function Home() {
  const [health, setHealth] = useState<string>('checking…');
  useEffect(() => {
    api<{ db: string }>('/health').then((h) => setHealth(`API ok · database ${h.db}`)).catch(() => setHealth('API not reachable. Run npm run dev:server'));
  }, []);
  return (
    <section className="hero">
      <div className="wrap">
        <p className="eyebrow">Made to measure</p>
        <h1>Made for your window.</h1>
        <p className="lead">Pick a fabric, see it on a real room, and get the price in seconds. We measure for free.</p>
        <div className="row">
          <Link to="/studio" className="pill">Design your curtains</Link>
          <Link to="/visit" className="link">Book a free visit ›</Link>
        </div>
        <p className="status">{health}</p>
      </div>
    </section>
  );
}
