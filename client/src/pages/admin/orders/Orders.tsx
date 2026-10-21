import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { api, post } from '../../../lib/api';
import { rupees } from '../../../lib/format';
import { Spark } from '../../../components/Icons';
import { AdminTop, Sheet, dateShort, errText, ist } from '../shared';
import '../../../styles/studio.css';

const STAGES = [['advance_paid', 'Advance paid', 'blue'], ['stitching', 'Stitching', 'purple'], ['ready_to_fit', 'Ready to fit', 'orange'], ['fitted', 'Fitted', 'green']] as const;
const NEXT: Record<string, string> = { advance_paid: 'stitching', stitching: 'ready_to_fit', ready_to_fit: 'fitted', fitted: 'closed' };
const LABEL: Record<string, string> = { advance_paid: 'Advance paid', stitching: 'Stitching', ready_to_fit: 'Ready to fit', fitted: 'Fitted', closed: 'Closed', cancelled: 'Cancelled' };
interface Card { _id: string; number: string; customer: { name: string }; windowsCount: number; stage: string; dueDate?: string; total: number; paid: number; balance: number; late: boolean; dueSoon: boolean }
interface Board { columns: Record<string, Card[]>; quoteSent: { _id: string; number: string; customer: { name: string }; total: number; windowsCount: number; sentAt?: string }[] }
interface Stats { orders: number; sales: number; quoteToOrder: number; avgDaysToFit: number | null; change: { orders: number; quoteToOrder: number }; topFabrics: { name: string; share: number }[] }
interface Order extends Card { payments: { amount: number; method: string; reference?: string; at: string }[]; timeline: { stage: string; note?: string; at: string; by?: { name: string } }[] }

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
            {board?.quoteSent.map((q) => <a key={q._id} className="kcard" href={`/admin/quotes/${q._id}`}><span className="kc-top"><b>{q.customer.name}</b><b>{rupees(q.total)}</b></span><span className="muted">{q.number} · {q.windowsCount} windows · sent {dateShort(q.sentAt)}</span></a>)}
          </section>
          {STAGES.map(([key, label, tone]) => (
            <section key={key} className="kcol"><header><i className={`dot ${tone}`} />{label}<span>{board?.columns[key]?.length ?? 0}</span></header>
              {board?.columns[key]?.map((o) => (
                <button key={o._id} type="button" className="kcard" onClick={() => setSp({ open: o._id })}>
                  <span className="kc-top"><b>{o.customer.name}</b><b>{rupees(o.total)}</b></span>
                  <span className="muted">{o.number} · {o.windowsCount} windows{o.dueDate ? ` · due ${dateShort(o.dueDate)}` : ''}</span>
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
  const [msg, setMsg] = useState<string | null>(null);
  const load = useCallback(() => api<Order>(`/admin/orders/${id}`).then((x) => { setO(x); setPay((p) => ({ ...p, amount: x.balance })); }).catch((e) => setMsg(errText(e))), [id]);
  useEffect(() => { void load(); }, [load]);
  async function move(stage: string) {
    try { await api(`/admin/orders/${id}/stage`, { method: 'PATCH', body: JSON.stringify({ stage, note: note || undefined }) }); setNote(''); await load(); onChanged(); setMsg(null); } catch (e) { setMsg(errText(e)); }
  }
  async function addPay() {
    try { await post(`/admin/orders/${id}/payments`, { amount: Number(pay.amount), method: pay.method, reference: pay.reference || undefined }); await load(); onChanged(); setMsg(null); } catch (e) { setMsg(errText(e)); }
  }
  return (
    <Sheet title={o ? `${o.number} · ${o.customer.name}` : 'Order'} onClose={onClose} wide>
      {!o ? <p className="muted">{msg ?? 'Loading…'}</p> : (<div className="order-sheet">
        <div className="os-money"><div><span>Total</span><b>{rupees(o.total)}</b></div><div><span>Paid</span><b>{rupees(o.paid)}</b></div><div><span>Balance</span><b className={o.balance ? 'due' : ''}>{rupees(o.balance)}</b></div><div><span>Stage</span><b>{LABEL[o.stage]}</b></div></div>
        {NEXT[o.stage] && (
          <div className="os-move">
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional), e.g. Sent to tailor" aria-label="Note" />
            <button type="button" className="btn primary" onClick={() => move(NEXT[o.stage])}>Move to {LABEL[NEXT[o.stage]]}</button>
            <button type="button" className="btn line danger" onClick={() => move('cancelled')}>Cancel order</button>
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
        {msg && <p className="err">{msg}</p>}
        <h3>Timeline</h3>
        <ol className="timeline">{[...o.timeline].reverse().map((t, i) => <li key={i}><b>{LABEL[t.stage] ?? t.stage}</b><span>{t.note}</span><span className="muted">{new Date(t.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}{t.by?.name ? ` · ${t.by.name}` : ''}</span></li>)}</ol>
        <p className="fine">Due {o.dueDate ?? '–'} · fitting date can change from Visits. Today is {ist(0)}.</p>
      </div>)}
    </Sheet>
  );
}
