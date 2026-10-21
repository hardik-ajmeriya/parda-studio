import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { api } from '../../lib/api';
import { rupees } from '../../lib/format';
import { fabricPhoto } from '../../lib/photos';
import { whatsappLink } from '../../config/site';
import '../../styles/home.css';
import '../../styles/studio.css';

interface Line { item: string; qty: number; unit: string; rate: number; amount: number }
interface Quote {
  number: string; customer: { name: string }; status: string; total: number; subtotal: number; discountAmount?: number; gstPercent?: number; gst?: number;
  validUntil: string; createdAt: string; advancePercent?: number;
  windows: { room: string; product: string; widthCm: number; heightCm: number; measured?: { widthCm?: number; heightCm?: number };
    fabricId?: { name: string; slug: string; images?: { url: string }[]; colours?: { name: string }[] }; sheerFabricId?: { name: string }; lines: Line[]; total: number }[];
}

export function QuoteView() {
  const { token = '' } = useParams();
  const [sp] = useSearchParams();
  const [q, setQ] = useState<Quote | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api<Quote>(`/quotes/public/${token}`).then(setQ).catch((e) => setError(e.message)); }, [token]);
  useEffect(() => { if (q) document.title = `Quotation ${q.number} · Parda Studio`; }, [q]);

  if (error) return <section className="soon"><div className="wrap"><h1>Quote not found</h1><p className="lead">Check the link, or <Link to="/studio">make a new one</Link>.</p></div></section>;
  if (!q) return <div className="center-note">Loading your quote…</div>;
  const date = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className="quote-page">
      <div className="wrap">
        {sp.get('visit') && <div className="saved-banner" role="status"><b>Saved.</b> We will call you to fix a time for the free measurement visit.</div>}
        <div className="studio-top">
          <div><p className="muted">{q.number} · {date(q.createdAt)} · valid until {date(q.validUntil)}</p><h1>Your quotation.</h1><p className="lead">Hi {q.customer.name.split(' ')[0]}, every line is shown. This is an estimate until our free visit.</p></div>
          <div className="row">
            <a className="pill pill-grey" href={`/api/quotes/public/${token}/pdf`} target="_blank" rel="noreferrer">Download PDF</a>
            <a className="pill" href={whatsappLink(`Hi, about my quote ${q.number}`)}>Ask on WhatsApp</a>
          </div>
        </div>
        <div className="quote-grid">
          <div className="quote-windows">
            {q.windows.map((w, i) => (
              <section key={i} className="qwin">
                <div className="qwin-head">
                  {w.fabricId && <img src={fabricPhoto(w.fabricId as never)} alt="" />}
                  <div><h2>Window {i + 1} · {w.room}</h2>
                    <span className="muted">{w.fabricId?.name}{w.sheerFabricId ? ` + ${w.sheerFabricId.name}` : ''} · {w.measured?.widthCm ?? w.widthCm} × {w.measured?.heightCm ?? w.heightCm} cm{w.measured?.widthCm ? ' (measured)' : ''}</span></div>
                </div>
                <table><tbody>
                  {w.lines.map((l) => <tr key={l.item}><td>{l.item}</td><td className="muted">{l.qty} {l.unit} × {rupees(l.rate)}</td><td>{rupees(l.amount)}</td></tr>)}
                  <tr className="sum-total"><td>Window total</td><td /><td>{rupees(w.total)}</td></tr>
                </tbody></table>
              </section>
            ))}
          </div>
          <aside className="quote-side">
            <section className="summary">
              <table><tbody>
                <tr><td>Subtotal</td><td>{rupees(q.subtotal)}</td></tr>
                {!!q.discountAmount && <tr><td>Discount</td><td>− {rupees(q.discountAmount)}</td></tr>}
                {!!q.gstPercent && <tr><td>GST {q.gstPercent}%</td><td>{rupees(q.gst)}</td></tr>}
                <tr className="sum-total big"><td>Total</td><td>{rupees(q.total)}</td></tr>
              </tbody></table>
              <p className="fine">Stitched and fitted. Measurement visit is free. Final price after the visit.</p>
            </section>
            <section className="card-dark"><b>Next: free visit</b><span>We measure every window and bring real samples. No payment now.</span><Link to={`/visit?quote=${token}`} className="link-dark">Book a visit</Link></section>
          </aside>
        </div>
      </div>
    </div>
  );
}
