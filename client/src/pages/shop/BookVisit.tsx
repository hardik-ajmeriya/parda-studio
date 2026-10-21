import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ApiError, api, post } from '../../lib/api';
import { photo } from '../../lib/photos';
import { rupees } from '../../lib/format';
import { SITE, telLink, whatsappLink } from '../../config/site';
import '../../styles/home.css';
import '../../styles/studio.css';
import '../../styles/shop.css';

const ist = (d: number) => new Date(Date.now() + d * 864e5 + 5.5 * 3600e3).toISOString().slice(0, 10);
const NEEDS = [['curtains', 'Curtains', 'room-gold-living'], ['sheers', 'Sheers', 'sheer-closeup'], ['blinds', 'Blinds', 'room-arch-window'], ['tracks', 'Tracks', 'sheer-border-room']] as const;
const SLOTS = [['morning', 'Morning', '10 am – 1 pm'], ['afternoon', 'Afternoon', '1 – 4 pm'], ['evening', 'Evening', '4 – 7 pm']] as const;

export function BookVisitPage() {
  const [sp] = useSearchParams();
  const token = sp.get('quote');
  const [quote, setQuote] = useState<{ _id: string; number: string; total: number; windows: unknown[]; customer: { name: string } } | null>(null);
  const [f, setF] = useState({ name: '', phone: '', line1: '', area: '', pincode: '', date: ist(1), slot: 'morning', windows: 2, needs: ['curtains'] as string[] });
  const [err, setErr] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [done, setDone] = useState<{ date: string; slot: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { document.title = 'Free measurement visit · Parda Studio'; }, []);
  useEffect(() => {
    if (!token) return;
    api<typeof quote>(`/quotes/public/${token}`).then((q) => {
      if (!q) return;
      setQuote(q); setF((s) => ({ ...s, name: s.name || q.customer.name, windows: q.windows.length || s.windows }));
    }).catch(() => {});
  }, [token]);

  const toggleNeed = (n: string) => setF((s) => ({ ...s, needs: s.needs.includes(n) ? s.needs.filter((x) => x !== n) : [...s.needs, n] }));
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setErr({}); setMsg(null);
    try {
      const phone = f.phone.replace(/[\s-]/g, '');
      const r = await post<{ date: string; slot: string }>('/visits/book', {
        quoteId: quote?._id, customer: { name: f.name, phone: /^\d{10}$/.test(phone) ? `+91${phone}` : phone },
        address: { line1: f.line1, area: f.area, city: 'Rajkot', pincode: f.pincode || undefined },
        preferredDate: f.date, slot: f.slot, windowsCount: f.windows, needs: f.needs,
      });
      setDone(r); window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e2) {
      if (e2 instanceof ApiError) {
        const flat: Record<string, string> = {};
        for (const [k, v] of Object.entries(e2.fields ?? {})) flat[k.replace(/^(customer|address)\./, '')] = v;
        setErr(flat); setMsg(e2.message);
      } else setMsg('Could not reach the server. Please call us.');
    } finally { setBusy(false); }
  }
  const dateLabel = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <>
      <div className="subbar"><div className="subbar-inner"><b>Free measurement visit</b><nav aria-label="Contact" /><a href={telLink()} className="pill pill-small pill-greyish">Call {SITE.phone}</a></div></div>
      <section className="visit-hero">
        <div className="wrap visit-hero-grid">
          <div className="vh-photo">
            <img src={photo('room-blue-sheer')} alt="Blue sheer by a window with cushions" />
            <span className="card-shade card-shade-tall" aria-hidden="true" />
            <div className="vh-text"><h1>We come to you. Free.</h1><p>We measure every window, bring real fabric samples and give you a final quote. Anywhere in {SITE.city}.</p>
              <div className="vh-tags"><span className="glass-dark">About 30–45 min</span><span className="glass-dark">No obligation</span><span className="glass-dark">Real samples</span></div></div>
          </div>
          {done ? (
            <div className="vform done" role="status">
              <span className="tick" aria-hidden="true">✓</span>
              <h2>Visit requested.</h2>
              <p className="lead">{dateLabel(done.date)}, {done.slot}. We will call you to confirm the exact time.</p>
              <div className="row gap-10"><a href={whatsappLink('Hi, I just booked a measurement visit.')} className="pill">WhatsApp us</a><Link to="/studio" className="pill pill-grey">Design while you wait</Link></div>
            </div>
          ) : (
            <form className="vform" onSubmit={submit} noValidate>
              <h2>Book your visit.</h2>
              {quote && <div className="linked"><img src={photo('room-sofa-tassel')} alt="" /><span><b>Linked to quote {quote.number}</b><span>{quote.windows.length} windows · {rupees(quote.total)} estimate</span></span></div>}
              <div className="field-row">
                <label className="field">Name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" aria-invalid={!!err.name} />{err.name && <small className="err">{err.name}</small>}</label>
                <label className="field">Mobile number<input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} inputMode="tel" autoComplete="tel" placeholder="98xxxxxxxx" aria-invalid={!!err.phone} />{err.phone && <small className="err">{err.phone}</small>}</label>
              </div>
              <label className="field">House and street<input value={f.line1} onChange={(e) => setF({ ...f, line1: e.target.value })} autoComplete="address-line1" aria-invalid={!!err.line1} />{err.line1 && <small className="err">{err.line1}</small>}</label>
              <div className="field-row">
                <label className="field">Area<input value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })} placeholder="e.g. Kalawad Road" aria-invalid={!!err.area} />{err.area && <small className="err">{err.area}</small>}</label>
                <label className="field">Pincode<input value={f.pincode} onChange={(e) => setF({ ...f, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })} inputMode="numeric" autoComplete="postal-code" placeholder="Optional" aria-invalid={!!err.pincode} />{err.pincode && <small className="err">{err.pincode}</small>}</label>
              </div>
              <div className="field-row">
                <label className="field">Preferred date<input type="date" value={f.date} min={ist(0)} max={ist(60)} onChange={(e) => setF({ ...f, date: e.target.value })} aria-invalid={!!err.preferredDate} />{err.preferredDate && <small className="err">{err.preferredDate}</small>}</label>
                <div className="field">Windows<div className="stepper"><button type="button" aria-label="Fewer windows" onClick={() => setF({ ...f, windows: Math.max(1, f.windows - 1) })}>−</button><b aria-live="polite">{f.windows}</b><button type="button" aria-label="More windows" onClick={() => setF({ ...f, windows: Math.min(50, f.windows + 1) })}>+</button></div></div>
              </div>
              <div className="field">Preferred time<div className="slots" role="radiogroup" aria-label="Preferred time">{SLOTS.map(([v, l, t]) => <button key={v} type="button" role="radio" aria-checked={f.slot === v} onClick={() => setF({ ...f, slot: v })}><b>{l}</b><span>{t}</span></button>)}</div></div>
              <div className="field">What do you need?<div className="needs">{NEEDS.map(([v, l, p]) => <button key={v} type="button" aria-pressed={f.needs.includes(v)} onClick={() => toggleNeed(v)}><img src={photo(p)} alt="" /><span>{l}</span></button>)}</div></div>
              {msg && !Object.keys(err).length && <p className="err" role="alert">{msg}</p>}
              <button className="pill pill-lg wide" type="submit" disabled={busy}>{busy ? 'Booking…' : 'Book my free visit'}</button>
              <p className="fine center">We use your number only to arrange this visit.</p>
            </form>
          )}
        </div>
      </section>
      <section className="sec"><div className="wrap stack">
        <div className="shead"><div className="shead-text"><span className="eyebrow-num">What happens next</span><h2>Three simple steps.</h2></div></div>
        <ol className="how-grid three">
          {[['room-mirror', 'Within a few hours', '1. We call to confirm', 'A quick call to fix the time and number of windows.'],
            ['fab-stack-neutral', 'Your chosen day', '2. We visit and measure', 'Every window measured. Real samples to touch.'],
            ['room-sofa-tassel', 'Same day', '3. You get the final quote', 'On WhatsApp, every line shown. No pressure.']].map(([p, d, t, s]) => (
            <li key={t}><img src={photo(p)} alt="" loading="lazy" /><span><span className="blue-label">{d}</span><b>{t}</b><span className="muted">{s}</span></span></li>
          ))}
        </ol>
      </div></section>
      <section className="sec sec-grey"><div className="wrap stack">
        <div className="shead"><div className="shead-text"><span className="eyebrow-num">Showroom</span><h2>Come and touch the fabrics.</h2></div></div>
        <div className="visit-grid">
          <div className="visit-photo"><img src={photo('room-mirror')} alt="Showroom corner with curtains" loading="lazy" /></div>
          <div className="visit-side"><div className="card"><b className="card-title">Visit the showroom</b><span className="muted">{SITE.address}</span><span className="muted">{SITE.hours}</span>
            <div className="row gap-10"><a href={telLink()} className="pill pill-grey">Call</a><a href={whatsappLink()} className="pill pill-grey">WhatsApp</a><a href={SITE.mapsUrl || '#'} className="pill pill-grey">Directions</a></div></div></div>
        </div>
      </div></section>
    </>
  );
}
