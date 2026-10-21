import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, openAuthed, post } from '../../../lib/api';
import { rupees } from '../../../lib/format';
import { fabricPhoto } from '../../../lib/photos';
import { Spark, Chat } from '../../../components/Icons';
import { AdminTop, Sheet, dateShort, errText, fieldErrors, ist } from '../shared';
import '../../../styles/studio.css';

interface Line { item: string; qty: number; unit: string; rate: number; amount: number }
interface QWindow { _id: string; room: string; product: string; style: string; lining: string; hardware: string; widthCm: number; heightCm: number;
  measured?: { widthCm?: number; heightCm?: number }; lines: Line[]; total: number;
  fabricId?: { _id: string; name: string; slug: string; stockMetres?: number; images?: { url: string }[]; colours?: { name: string }[] }; sheerFabricId?: { name: string } }
interface Quote { _id: string; number: string; publicToken: string; status: string; customer: { name: string; phone: string; area?: string; language?: string };
  windows: QWindow[]; subtotal: number; discount?: { type: 'flat' | 'percent'; value: number }; discountAmount?: number; gstPercent?: number; gst?: number; total: number;
  advancePercent?: number; validUntil: string; createdAt: string; notes?: string; leadId?: string }
interface FabricOpt { _id: string; name: string; category: string; quality?: string; stockMetres?: number; pricePerMetre?: number; isActive: boolean }
interface Row { _id: string; number: string; customer: { name: string }; status: string; total: number; windowsCount: number; createdAt: string }

const ST: Record<string, string> = { submitted: 'blue', draft: 'orange', sent: 'purple', accepted: 'green', expired: 'grey' };
const FILTERS = [['', 'All'], ['submitted', 'New'], ['draft', 'Draft'], ['sent', 'Sent'], ['accepted', 'Accepted']] as const;

export function Quotes() {
  const { id } = useParams();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const load = useCallback(() => api<{ items: Row[] }>(`/admin/quotes?${new URLSearchParams({ status, q, limit: '50' })}`).then((r) => setRows(r.items)).catch(() => setRows([])), [status, q]);
  useEffect(() => { const t = setTimeout(load, q ? 250 : 0); return () => clearTimeout(t); }, [load, q]);

  return (
    <div className={`leads${id ? ' has-pane' : ''}`}>
      <AdminTop title="Quotes" sub="Website quotes and final quotes after the visit" />
      <div className="leads-body">
        <div className="lead-col">
          <div className="lead-tools"><input type="search" placeholder="Search number, name, phone" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search quotes" /></div>
          <div className="seg seg-sm" role="radiogroup" aria-label="Status">{FILTERS.map(([v, l]) => <button key={v || 'all'} type="button" role="radio" aria-checked={status === v} onClick={() => setStatus(v)}>{l}</button>)}</div>
          <ul className="lead-items">
            {!rows && <li className="muted pad">Loading…</li>}
            {rows?.length === 0 && <li className="muted pad">No quotes here.</li>}
            {rows?.map((r) => (
              <li key={r._id}><Link to={`/admin/quotes/${r._id}`} className={`lead-item${id === r._id ? ' on' : ''}`}>
                <span className="li-body">
                  <span className="li-top"><b>{r.number} · {r.customer.name}</b><span>{dateShort(r.createdAt)}</span></span>
                  <span className="li-meta">{r.windowsCount} window{r.windowsCount > 1 ? 's' : ''} · {rupees(r.total)}<b className={`st ${ST[r.status]}`}>{r.status}</b></span>
                </span>
              </Link></li>
            ))}
          </ul>
        </div>
        {id ? <QuotePane key={id} id={id} onChanged={load} /> : <div className="lead-pane empty"><p className="muted">Pick a quote to enter measured sizes, check it and send it.</p></div>}
      </div>
    </div>
  );
}

function QuotePane({ id, onChanged }: { id: string; onChanged: () => void }) {
  const nav = useNavigate();
  const [q, setQ] = useState<Quote | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [checks, setChecks] = useState<{ level: string; text: string }[] | null>(null);
  const [checking, setChecking] = useState(false);
  const [terms, setTerms] = useState({ type: 'flat' as 'flat' | 'percent', value: 0, advancePercent: 50, validDays: 15, notes: '' });
  const [message, setMessage] = useState('');
  const [ordering, setOrdering] = useState(false);
  const [fabrics, setFabrics] = useState<FabricOpt[]>([]);
  useEffect(() => { api<{ items: FabricOpt[] }>('/admin/fabrics?show=active').then((r) => setFabrics(r.items)).catch(() => {}); }, []);

  const load = useCallback(() => api<Quote>(`/admin/quotes/${id}`).then((x) => {
    setQ(x);
    setTerms({ type: x.discount?.type ?? 'flat', value: x.discount?.value ?? 0, advancePercent: x.advancePercent ?? 50, validDays: 15, notes: x.notes ?? '' });
    setMessage(`Hi ${x.customer.name.split(' ')[0]}, your final quote for ${x.windows.length} window${x.windows.length > 1 ? 's' : ''} is ${rupees(x.total)}, stitched and fitted. Every line is in the link below. – Parda Studio`);
  }).catch((e) => setErr(errText(e))), [id]);
  useEffect(() => { void load(); }, [load]);
  const flash = (t: string) => { setToast(t); setTimeout(() => setToast(null), 2200); };

  async function saveWindow(w: QWindow, patch: Record<string, unknown>, done = 'Measured size saved, price updated') {
    try { await api(`/admin/quotes/${id}/windows/${w._id}`, { method: 'PATCH', body: JSON.stringify(patch) }); await load(); onChanged(); flash(done); setChecks(null); }
    catch (e) { setErr(errText(e)); }
  }
  async function saveTerms() {
    try { await api(`/admin/quotes/${id}`, { method: 'PATCH', body: JSON.stringify({ discount: { type: terms.type, value: Number(terms.value) || 0 }, advancePercent: Number(terms.advancePercent), validDays: Number(terms.validDays), notes: terms.notes }) }); await load(); onChanged(); flash('Saved'); }
    catch (e) { setErr(errText(e)); }
  }
  async function check() { setChecking(true); try { setChecks((await post<{ checks: { level: string; text: string }[] }>(`/admin/quotes/${id}/ai-check`)).checks); } catch (e) { setErr(errText(e)); } finally { setChecking(false); } }
  async function send() {
    try {
      const r = await post<{ whatsappUrl: string }>(`/admin/quotes/${id}/send`, { channel: 'whatsapp', language: q?.customer.language ?? 'en', message, attachPdf: true });
      window.open(r.whatsappUrl, '_blank', 'noopener'); await load(); onChanged(); flash('Marked as sent');
    } catch (e) { setErr(errText(e)); }
  }

  if (!q) return <div className="lead-pane"><p className={err ? 'err' : 'muted'}>{err ?? 'Loading…'}</p></div>;
  return (
    <div className="lead-pane">
      <Link to="/admin/quotes" className="back-link">‹ All quotes</Link>
      <header className="lp-head">
        <div className="lp-who"><h1>Quote {q.number}</h1><span className="muted">{q.customer.name} · {q.customer.phone}{q.customer.area ? ` · ${q.customer.area}` : ''} · valid until {dateShort(q.validUntil)}</span></div>
        <div className="lp-actions">
          <span className={`st ${ST[q.status]}`}>{q.status}</span>
          <button type="button" className="btn line" onClick={() => openAuthed(`/admin/quotes/${id}/pdf`).catch((e) => setErr(errText(e)))}>PDF</button>
          <a className="btn line" href={`/quote/${q.publicToken}`} target="_blank" rel="noreferrer">Customer view</a>
          {q.leadId && <Link className="btn line" to={`/admin/leads/${q.leadId}`}>Lead</Link>}
          {q.status !== 'accepted' && <button type="button" className="btn primary" onClick={() => setOrdering(true)}>Create order</button>}
        </div>
        {toast && <span className="saved" role="status">{toast}</span>}
      </header>
      <div className="q-grid">
        <div className="q-windows">
          {q.windows.map((w, i) => <WindowBlock key={w._id} w={w} n={i + 1} fabrics={fabrics} onSave={saveWindow} />)}
        </div>
        <aside className="q-side">
          <section className="side-card">
            <table className="q-totals"><tbody>
              {q.windows.map((w, i) => <tr key={w._id}><td>Window {i + 1} · {w.room}</td><td>{rupees(w.total)}</td></tr>)}
              {!!q.discountAmount && <tr><td>Discount</td><td>− {rupees(q.discountAmount)}</td></tr>}
              {!!q.gstPercent && <tr><td>GST {q.gstPercent}%</td><td>{rupees(q.gst)}</td></tr>}
              <tr className="big"><td>Final price</td><td>{rupees(q.total)}</td></tr>
            </tbody></table>
            <div className="terms">
              <label>Discount<span className="inline"><select value={terms.type} onChange={(e) => setTerms({ ...terms, type: e.target.value as 'flat' | 'percent' })}><option value="flat">₹</option><option value="percent">%</option></select>
                <input inputMode="numeric" value={terms.value} onChange={(e) => setTerms({ ...terms, value: Number(e.target.value.replace(/\D/g, '')) })} /></span></label>
              <label>Advance %<input inputMode="numeric" value={terms.advancePercent} onChange={(e) => setTerms({ ...terms, advancePercent: Number(e.target.value.replace(/\D/g, '')) })} /></label>
              <label>Valid for (days)<input inputMode="numeric" value={terms.validDays} onChange={(e) => setTerms({ ...terms, validDays: Number(e.target.value.replace(/\D/g, '')) })} /></label>
              <label className="full">Note on the quote<input value={terms.notes} onChange={(e) => setTerms({ ...terms, notes: e.target.value })} placeholder="e.g. Fitting on Saturday" /></label>
              <button type="button" className="btn grey" onClick={saveTerms}>Save terms</button>
            </div>
          </section>
          <section className="ai-card">
            <div className="ai-head"><Spark size={16} /><b>Quote check</b><button type="button" className="link-btn" onClick={check} disabled={checking}>{checking ? 'Checking…' : checks ? 'Check again' : 'Run check'}</button></div>
            {checks ? <ul className="checks">{checks.map((c, i) => <li key={i} className={c.level}><span aria-hidden="true">{c.level === 'warn' ? '!' : c.level === 'ok' ? '✓' : 'i'}</span>{c.text}</li>)}</ul>
              : <p className="muted">Checks size changes, stock for every fabric, big discounts and similar quotes.</p>}
          </section>
          <section className="side-card">
            <b>Send on WhatsApp</b>
            <textarea className="reply-text" rows={4} value={message} onChange={(e) => setMessage(e.target.value)} />
            <span className="fine">The customer’s quote link (with PDF) is added at the end.</span>
            <button type="button" className="btn primary" onClick={send} disabled={message.trim().length < 5}><Chat size={15} /> Send quote</button>
          </section>
        </aside>
      </div>
      {err && <p className="err">{err}</p>}
      {ordering && <CreateOrder quote={q} onClose={() => setOrdering(false)} onDone={(oid) => { setOrdering(false); onChanged(); nav(`/admin/orders?open=${oid}`); }} />}
    </div>
  );
}

function WindowBlock({ w, n, fabrics, onSave }: { w: QWindow; n: number; fabrics: FabricOpt[]; onSave: (w: QWindow, patch: Record<string, unknown>, done?: string) => void }) {
  const current = fabrics.find((f) => f._id === w.fabricId?._id);
  const options = current ? fabrics.filter((f) => f.category === current.category) : [];
  const [wd, setWd] = useState(String(w.measured?.widthCm ?? w.widthCm));
  const [ht, setHt] = useState(String(w.measured?.heightCm ?? w.heightCm));
  const changed = Number(wd) !== (w.measured?.widthCm ?? w.widthCm) || Number(ht) !== (w.measured?.heightCm ?? w.heightCm);
  return (
    <section className="qwin">
      <div className="qwin-head">
        {w.fabricId && <img src={fabricPhoto(w.fabricId as never)} alt="" />}
        <div><h2>Window {n} · {w.room}</h2><span className="muted">{w.fabricId?.name}{w.sheerFabricId ? ` + ${w.sheerFabricId.name}` : ''} · {w.style.replace('_', ' ')} · {w.lining} lining</span></div>
      </div>
      {options.length > 1 && (
        <label className="change-fabric">Fabric
          <select value={w.fabricId?._id} onChange={(e) => { const f = options.find((x) => x._id === e.target.value); if (f) onSave(w, { fabricId: f._id }, `Fabric changed to ${f.name}, price updated`); }}>
            {options.map((f) => <option key={f._id} value={f._id}>{f.name}{f.quality ? ` · ${f.quality}` : ''}{f.category !== 'blind' ? ` · ${(f.stockMetres ?? 0) <= 0 ? 'out of stock' : `${f.stockMetres} m`}` : ''}</option>)}
          </select>
        </label>
      )}
      <div className="measure">
        <span className="muted">Customer said {w.widthCm} × {w.heightCm} cm</span>
        <label>Measured width<input inputMode="numeric" value={wd} onChange={(e) => setWd(e.target.value.replace(/\D/g, ''))} /></label>
        <label>Measured height<input inputMode="numeric" value={ht} onChange={(e) => setHt(e.target.value.replace(/\D/g, ''))} /></label>
        <button type="button" className="btn primary small" disabled={!changed && !!w.measured?.widthCm} onClick={() => onSave(w, { measured: { widthCm: Number(wd), heightCm: Number(ht) } })}>{w.measured?.widthCm && !changed ? 'Measured ✓' : 'Save size'}</button>
      </div>
      <table><tbody>
        {w.lines.map((l) => <tr key={l.item}><td>{l.item}</td><td className="muted">{l.qty} {l.unit} × {rupees(l.rate)}</td><td>{rupees(l.amount)}</td></tr>)}
        <tr className="sum-total"><td>Window total</td><td /><td>{rupees(w.total)}</td></tr>
      </tbody></table>
    </section>
  );
}

function CreateOrder({ quote, onClose, onDone }: { quote: Quote; onClose: () => void; onDone: (id: string) => void }) {
  const [f, setF] = useState({ amount: Math.round((quote.total * (quote.advancePercent ?? 50)) / 100), method: 'upi', reference: '', dueDate: ist(7) });
  const [err, setErr] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [created, setCreated] = useState<{ _id: string; warnings?: string[] } | null>(null);
  if (created) return (
    <Sheet title="Order created" onClose={() => onDone(created._id)}>
      <p>Fabric for this order has been taken out of stock.</p>
      <div className="warn-box">{created.warnings?.map((t, i) => <p key={i}>{t}</p>)}</div>
      <button type="button" className="pill pill-lg wide" onClick={() => onDone(created._id)}>Open the order</button>
    </Sheet>
  );
  async function submit() {
    try {
      const o = await post<{ _id: string; warnings?: string[] }>('/admin/orders', { quoteId: quote._id, advance: { amount: Number(f.amount), method: f.method, reference: f.reference || undefined }, dueDate: f.dueDate });
      if (o.warnings?.length) { setCreated(o); return; }
      onDone(o._id);
    }
    catch (e) { setErr(fieldErrors(e)); setMsg(errText(e)); }
  }
  return (
    <Sheet title="Create order" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
        <p className="muted">{quote.number} · {quote.customer.name} · total {rupees(quote.total)}</p>
        <div className="field-row">
          <label className="field">Advance received (₹)<input inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: Number(e.target.value.replace(/\D/g, '')) })} aria-invalid={!!err['advance.amount']} />{err['advance.amount'] && <small className="err">{err['advance.amount']}</small>}</label>
          <label className="field">Paid by<select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}><option value="upi">UPI</option><option value="cash">Cash</option><option value="card">Card</option><option value="bank">Bank transfer</option></select></label>
        </div>
        <div className="field-row">
          <label className="field">Reference<input value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} placeholder="UPI ref (optional)" /></label>
          <label className="field">Fitting due<input type="date" value={f.dueDate} min={ist(0)} onChange={(e) => setF({ ...f, dueDate: e.target.value })} /></label>
        </div>
        {msg && <p className="err">{msg}</p>}
        <button className="pill pill-lg wide" type="submit">Create order</button>
      </form>
    </Sheet>
  );
}
