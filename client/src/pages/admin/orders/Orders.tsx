import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { SITE } from '../../../config/site';
import { api, post } from '../../../lib/api';
import { rupees } from '../../../lib/format';
import { Spark } from '../../../components/Icons';
import { AdminTop, Sheet, dateShort, errText, ist, waNumber } from '../shared';
import '../../../styles/studio.css';

const STAGES = [['advance_paid', 'Advance paid', 'blue'], ['stitching', 'Stitching', 'purple'], ['ready_to_fit', 'Ready to fit', 'orange'], ['fitted', 'Fitted', 'green']] as const;
const NEXT: Record<string, string> = { advance_paid: 'stitching', stitching: 'ready_to_fit', ready_to_fit: 'fitted', fitted: 'closed' };
const LABEL: Record<string, string> = { advance_paid: 'Advance paid', stitching: 'Stitching', ready_to_fit: 'Ready to fit', fitted: 'Fitted', closed: 'Closed', cancelled: 'Cancelled' };
interface Card { _id: string; number: string; customer: { name: string }; windowsCount: number; stage: string; dueDate?: string; total: number; paid: number; balance: number; late: boolean; dueSoon: boolean }
interface Board { columns: Record<string, Card[]>; quoteSent: { _id: string; number: string; customer: { name: string }; total: number; windowsCount: number; sentAt?: string }[] }
interface Stats { orders: number; sales: number; quoteToOrder: number; avgDaysToFit: number | null; change: { orders: number; quoteToOrder: number }; topFabrics: { name: string; share: number }[] }
interface Order extends Omit<Card, 'customer'> { customer: { name: string; phone: string; address?: { area?: string } }; quoteId?: { _id: string; number: string; publicToken: string }; reviewAskedAt?: string; payments: { amount: number; method: string; reference?: string; at: string }[]; timeline: { stage: string; note?: string; at: string; by?: { name: string } }[] }

export function Orders() {
  const [sp, setSp] = useSearchParams();
  const [board, setBoard] = useState<Board | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [insights, setInsights] = useState<{ title: string; text: string; type: string }[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const openId = sp.get('open');

  const load = useCallback(() => {
    api<Board>('/admin/orders').then(setBoard).catch((e) => setErr(errText(e)));
    api<Stats>('/admin/stats/monthly').then(setStats).catch(() => {});
    api<{ items: typeof insights }>('/admin/ai/insights').then((r) => setInsights(r.items)).catch(() => {});
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="orders">
      <AdminTop title="Orders" sub="From quote to fitted window" />
      <div className="orders-body">
        <div className="kpis wide">
          <div><span>Orders this month</span><b>{stats?.orders ?? '–'}</b><em className={stats && stats.change.orders >= 0 ? 'up' : 'down'}>{stats ? `${stats.change.orders >= 0 ? '+' : ''}${stats.change.orders} vs last month` : ''}</em></div>
          <div><span>Sales this month</span><b>{stats ? rupees(stats.sales) : '–'}</b><em>{stats ? `from ${stats.orders} orders` : ''}</em></div>
          <div><span>Quote → order</span><b>{stats ? `${stats.quoteToOrder}%` : '–'}</b><em className={stats && stats.change.quoteToOrder >= 0 ? 'up' : 'down'}>{stats ? `${stats.change.quoteToOrder >= 0 ? '+' : ''}${stats.change.quoteToOrder} points` : ''}</em></div>
          <div><span>Avg. days to fit</span><b>{stats?.avgDaysToFit ?? '–'}</b><em>{stats?.topFabrics[0] ? `Top fabric: ${stats.topFabrics[0].name}` : ''}</em></div>
        </div>
        <section className="insights" aria-label="This week">
          <div className="ai-head"><Spark size={16} /><b>This week</b><span className="ai-note">From your orders, stock and quotes</span></div>
          {insights === null ? <p>Loading…</p> : insights.length === 0 ? <p>Nothing needs attention. 👍</p> : (
            <div className="ins-grid">{insights.slice(0, 6).map((i, k) => <div key={k}><b>{i.title}</b><span>{i.text}</span></div>)}</div>
          )}
          <AskShop />
        </section>
        <div className="kanban">
          <section className="kcol"><header><i className="dot" />Quote sent<span>{board?.quoteSent.length ?? 0}</span></header>
            {board?.quoteSent.map((q) => <a key={q._id} className="kcard" href={`/admin/quotes/${q._id}`}><span className="kc-top"><b>{q.customer.name}</b><b>{rupees(q.total)}</b></span><span className="muted">{q.number} · {q.windowsCount} window{q.windowsCount === 1 ? "" : "s"} · sent {dateShort(q.sentAt)}</span></a>)}
          </section>
          {STAGES.map(([key, label, tone]) => (
            <section key={key} className="kcol"><header><i className={`dot ${tone}`} />{label}<span>{board?.columns[key]?.length ?? 0}</span></header>
              {board?.columns[key]?.map((o) => (
                <button key={o._id} type="button" className="kcard" onClick={() => setSp({ open: o._id })}>
                  <span className="kc-top"><b>{o.customer.name}</b><b>{rupees(o.total)}</b></span>
                  <span className="muted">{o.number} · {o.windowsCount} window{o.windowsCount === 1 ? "" : "s"}{o.dueDate ? ` · due ${dateShort(o.dueDate)}` : ''}</span>
                  <span className="kc-tags">{o.late && <span className="st red">Late</span>}{o.dueSoon && <span className="st orange">Due soon</span>}{o.balance > 0 && key === 'fitted' && <span className="st orange">{rupees(o.balance)} due</span>}</span>
                </button>
              ))}
            </section>
          ))}
        </div>
        {err && <p className="err">{err}</p>}
      </div>
      {openId && <OrderSheet id={openId} onClose={() => setSp({})} onChanged={load} />}
    </div>
  );
}

function AskShop() {
  const [q, setQ] = useState('');
  const [a, setA] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function ask(e: FormEvent) {
    e.preventDefault(); if (q.trim().length < 3) return;
    setBusy(true);
    try { setA((await post<{ answer: string }>('/admin/ai/ask', { question: q })).answer); } catch (e2) { setA(errText(e2)); } finally { setBusy(false); }
  }
  return (
    <form className="ask-shop" onSubmit={ask}>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask about your shop: “Which fabric sold most this month?”" aria-label="Ask about your shop" maxLength={300} />
      <button type="submit" disabled={busy}>{busy ? '…' : 'Ask'}</button>
      {a && <p className="ask-answer">{a}</p>}
    </form>
  );
}

function OrderSheet({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const [o, setO] = useState<Order | null>(null);
  const [pay, setPay] = useState({ amount: 0, method: 'cash', reference: '' });
  const [note, setNote] = useState('');
  const [due, setDue] = useState('');
  const [fit, setFit] = useState<{ date: string; startTime: string; assignedTo: string } | null>(null);
  const [team, setTeam] = useState<{ _id: string; name: string; role: string }[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [info, setInfo] = useState<string[]>([]);
  const load = useCallback(() => api<Order>(`/admin/orders/${id}`).then((x) => { setO(x); setDue(x.dueDate ?? ''); setPay((p) => ({ ...p, amount: x.balance })); }).catch((e) => setMsg(errText(e))), [id]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { api<{ items: typeof team }>('/admin/team').then((r) => setTeam(r.items)).catch(() => {}); }, []);
  async function run(fn: () => Promise<unknown>, done?: string) {
    try { await fn(); await load(); onChanged(); setMsg(null); if (done) setInfo([done]); } catch (e) { setMsg(errText(e)); }
  }
  const move = (stage: string) => {
    if (stage === 'cancelled' && !confirm('Cancel this order? Fabric taken for it goes back into stock.')) return;
    return run(() => api(`/admin/orders/${id}/stage`, { method: 'PATCH', body: JSON.stringify({ stage, note: note || undefined }) }).then(() => setNote('')));
  };
  const addPay = () => run(() => post(`/admin/orders/${id}/payments`, { amount: Number(pay.amount), method: pay.method, reference: pay.reference || undefined }), 'Payment added.');
  const saveDue = () => run(() => api(`/admin/orders/${id}`, { method: 'PATCH', body: JSON.stringify({ dueDate: due }) }), 'Due date saved.');
  async function bookFitting() {
    if (!fit) return;
    try {
      const r = await post<{ warnings?: string[] }>('/admin/visits', { type: 'fitting', orderId: id, date: fit.date, startTime: fit.startTime, durationMin: 90, assignedTo: fit.assignedTo || undefined });
      setFit(null); setMsg(null); setInfo(['Fitting booked. It is on the Visits calendar.', ...(r.warnings ?? [])]);
    } catch (e) { setMsg(errText(e)); }
  }
  const active = o && !['closed', 'cancelled'].includes(o.stage);
  const reviewText = o ? `Hi ${o.customer.name.split(' ')[0]}, thank you for choosing ${SITE.name}! We hope you love your new curtains. Could you spare a minute to leave us a review?${SITE.reviewUrl ? ` ${SITE.reviewUrl}` : ''}` : '';
  return (
    <Sheet title={o ? `${o.number} · ${o.customer.name}` : 'Order'} onClose={onClose} wide>
      {!o ? <p className="muted">{msg ?? 'Loading…'}</p> : (<div className="order-sheet">
        <div className="os-money"><div><span>Total</span><b>{rupees(o.total)}</b></div><div><span>Paid</span><b>{rupees(o.paid)}</b></div><div><span>Balance</span><b className={o.balance ? 'due' : ''}>{rupees(o.balance)}</b></div><div><span>Stage</span><b>{LABEL[o.stage]}</b></div></div>
        <div className="row gap-10 links-row">
          {o.quoteId && <Link className="btn line small" to={`/admin/quotes/${o.quoteId._id}`}>Quote {o.quoteId.number}</Link>}
          {o.customer.phone && <a className="btn line small" href={`tel:${o.customer.phone}`}>Call</a>}
          {o.customer.phone && <a className="btn line small" href={`https://wa.me/${waNumber(o.customer.phone)}`} target="_blank" rel="noreferrer">WhatsApp</a>}
        </div>
        {NEXT[o.stage] && (
          <div className="os-move">
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional), e.g. Sent to tailor" aria-label="Note" />
            <button type="button" className="btn primary" onClick={() => move(NEXT[o.stage])}>Move to {LABEL[NEXT[o.stage]]}</button>
            <button type="button" className="btn line danger" onClick={() => move('cancelled')}>Cancel order</button>
          </div>
        )}
        {active && (
          <div className="os-pay os-due">
            <label className="field">Due date<input type="date" value={due} min={ist(0)} onChange={(e) => setDue(e.target.value)} /></label>
            <button type="button" className="btn grey" disabled={!due || due === o.dueDate} onClick={saveDue}>Save date</button>
            {!fit && <button type="button" className="btn line" onClick={() => setFit({ date: o.dueDate && o.dueDate >= ist(0) ? o.dueDate : ist(1), startTime: '11:00', assignedTo: '' })}>Schedule fitting</button>}
          </div>
        )}
        {fit && (
          <div className="os-fit">
            <b>Book the fitting</b>
            <label className="field">Fitting date<input type="date" value={fit.date} min={ist(0)} onChange={(e) => setFit({ ...fit, date: e.target.value })} /></label>
            <label className="field">Time<input type="time" value={fit.startTime} step={1800} onChange={(e) => setFit({ ...fit, startTime: e.target.value })} /></label>
            <label className="field">Fitter<select value={fit.assignedTo} onChange={(e) => setFit({ ...fit, assignedTo: e.target.value })}><option value="">Decide later</option>{team.map((t) => <option key={t._id} value={t._id}>{t.name} ({t.role})</option>)}</select></label>
            <div className="row gap-10"><button type="button" className="btn primary" onClick={bookFitting}>Book fitting</button>
            <button type="button" className="btn grey" onClick={() => setFit(null)}>Close</button></div>
          </div>
        )}
        {o.balance > 0 && o.stage !== 'cancelled' && (
          <div className="os-pay">
            <label className="field">Payment (₹)<input inputMode="numeric" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: Number(e.target.value.replace(/\D/g, '')) })} /></label>
            <label className="field">By<select value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })}><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank">Bank</option></select></label>
            <label className="field">Reference<input value={pay.reference} onChange={(e) => setPay({ ...pay, reference: e.target.value })} /></label>
            <button type="button" className="btn grey" onClick={addPay}>Add payment</button>
          </div>
        )}
        {['fitted', 'closed'].includes(o.stage) && o.customer.phone && (
          <div className="os-review">
            <span>{o.reviewAskedAt ? `Review asked on ${dateShort(o.reviewAskedAt)}` : 'Happy customer? Ask for a Google review.'}</span>
            <a className="btn line small" href={`https://wa.me/${waNumber(o.customer.phone)}?text=${encodeURIComponent(reviewText)}`} target="_blank" rel="noreferrer"
              onClick={() => { void run(() => post(`/admin/orders/${id}/review-asked`, {})); }}>{o.reviewAskedAt ? 'Ask again' : 'Ask for review'}</a>
          </div>
        )}
        {info.length > 0 && <div className="warn-box">{info.map((t, i) => <p key={i}>{t}</p>)}</div>}
        {msg && <p className="err">{msg}</p>}
        <h3>Timeline</h3>
        <ol className="timeline">{[...o.timeline].reverse().map((t, i) => <li key={i}><b>{LABEL[t.stage] ?? t.stage}</b><span>{t.note}</span><span className="muted">{new Date(t.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}{t.by?.name ? ` · ${t.by.name}` : ''}</span></li>)}</ol>
        <p className="fine">Today is {ist(0)}. Fittings you book here show up on the Visits calendar.</p>
      </div>)}
    </Sheet>
  );
}
