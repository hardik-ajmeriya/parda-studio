import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api, post } from '../../../lib/api';
import { rupees } from '../../../lib/format';
import { fabricPhoto } from '../../../lib/photos';
import { Spark, Chat } from '../../../components/Icons';
import { Seg } from '../../../components/Seg';
import { STATUS, SOURCE, initials, type AiSummary, type LeadDetail, type LeadStatus } from './types';
import { BookVisit } from './BookVisit';

type Lang = 'en' | 'gu' | 'hi';
type Goal = 'book_visit' | 'send_quote' | 'follow_up';
const waNumber = (p: string) => p.replace(/\D/g, '').replace(/^(\d{10})$/, '91$1');
const LINING: Record<string, string> = { none: 'no lining', standard: 'standard lining', dimout: 'dim-out lining', blackout: 'blackout lining' };
const PRODUCT: Record<string, string> = { curtain: 'Curtain', curtain_sheer: 'Curtain + sheer', sheer: 'Sheer', blinds: 'Blind' };

export function LeadPane({ id, onChanged }: { id: string; onChanged: () => void }) {
  const [lead, setLead] = useState<LeadDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [summ, setSumm] = useState(false);
  const [lang, setLang] = useState<Lang>('en');
  const [goal, setGoal] = useState<Goal>('book_visit');
  const [reply, setReply] = useState('');
  const [replyBusy, setReplyBusy] = useState(false);
  const [notes, setNotes] = useState('');
  const [saved, setSaved] = useState<string | null>(null);
  const [booking, setBooking] = useState(false);

  const load = () => api<LeadDetail>(`/admin/leads/${id}`).then((l) => {
    setLead(l); setNotes(l.notes ?? ''); setLang(l.customer.language ?? 'en');
    setGoal(l.visits.some((v) => v.status !== 'cancelled') ? 'send_quote' : 'book_visit');
  }).catch((e) => setError(e.message));
  useEffect(() => { setLead(null); setReply(''); setError(null); void load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function regenerate() {
    setSumm(true);
    try { const s = await post<AiSummary>(`/admin/leads/${id}/ai-summary`); setLead((l) => (l ? { ...l, aiSummary: s } : l)); }
    catch (e) { setError((e as Error).message); } finally { setSumm(false); }
  }
  async function draft() {
    setReplyBusy(true);
    try { const r = await post<{ text: string }>(`/admin/leads/${id}/ai-reply`, { language: lang, goal, tone: 'friendly', maxWords: 45 }); setReply(r.text); }
    catch (e) { setError((e as Error).message); } finally { setReplyBusy(false); }
  }
  async function patch(body: { status?: LeadStatus; notes?: string }, msg: string) {
    try {
      const l = await api<LeadDetail>(`/admin/leads/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
      setLead((p) => (p ? { ...p, status: l.status, notes: l.notes } : p)); setSaved(msg); onChanged();
      setTimeout(() => setSaved(null), 2000);
    } catch (e) { setError((e as Error).message); }
  }

  if (error && !lead) return <div className="lead-pane"><p className="err">{error}</p></div>;
  if (!lead) return <div className="lead-pane"><p className="muted">Loading…</p></div>;
  const s = lead.aiSummary;
  const wa = `https://wa.me/${waNumber(lead.customer.phone)}?text=${encodeURIComponent(reply)}`;

  return (
    <div className="lead-pane">
      <Link to="/admin/leads" className="back-link">‹ All leads</Link>
      <header className="lp-head">
        <span className="avatar lg" aria-hidden="true">{initials(lead.customer.name)}</span>
        <div className="lp-who">
          <h1>{lead.customer.name}</h1>
          <span className="muted">{lead.customer.phone}{lead.customer.area ? ` · ${lead.customer.area}` : ''} · {SOURCE[lead.source].label}</span>
        </div>
        <div className="lp-actions">
          <a className="btn line" href={`tel:${lead.customer.phone}`}>Call</a>
          <a className="btn line" href={`https://wa.me/${waNumber(lead.customer.phone)}`} target="_blank" rel="noreferrer"><Chat size={15} /> WhatsApp</a>
          <button type="button" className="btn primary" onClick={() => setBooking(true)}>Book visit</button>
        </div>
      </header>

      <div className="lp-chips">
        <label className="status-pick">
          <span className="sr-only">Status</span>
          <select value={lead.status} onChange={(e) => patch({ status: e.target.value as LeadStatus }, 'Status saved')} className={`st ${STATUS[lead.status].tone}`}>
            {Object.entries(STATUS).map(([v, { label }]) => <option key={v} value={v}>{label}</option>)}
          </select>
        </label>
        {lead.need && <span className="chip">{lead.need}</span>}
        {lead.quote?.wantsVisit && <span className="chip">Wants a visit</span>}
        {lead.customer.language && lead.customer.language !== 'en' && <span className="chip">Speaks {lead.customer.language === 'gu' ? 'Gujarati' : 'Hindi'}</span>}
        {saved && <span className="saved" role="status">{saved}</span>}
      </div>

      <section className="ai-card" aria-label="AI lead summary">
        <div className="ai-head"><Spark size={17} /><b>Lead summary</b><button type="button" className="link-btn" onClick={regenerate} disabled={summ}>{summ ? 'Writing…' : s ? 'Write again' : 'Write summary'}</button><span className="ai-note">AI · you check it</span></div>
        {s ? (<>
          <p>{s.text}</p>
          <div className="ai-stats">
            <div><span>Chance to buy</span><b className={`chance ${s.chance}`}>{s.chance[0].toUpperCase() + s.chance.slice(1)}</b></div>
            <div><span>Estimate</span><b>{rupees(s.estimate ?? lead.quote?.total)}</b></div>
            <div><span>Next step</span><b>{s.nextStep}</b></div>
          </div>
        </>) : <p className="muted">No summary yet. It is written a moment after a website quote, or press “Write summary”.</p>}
      </section>

      <div className="lp-two">
        <section>
          <h2 className="lp-h">{lead.quote ? <>Their design · <a href={`/quote/${lead.quote.publicToken}`} target="_blank" rel="noreferrer">{lead.quote.number}</a></> : 'Their design'}</h2>
          {lead.quote ? lead.quote.windows.map((w, i) => (
            <div key={i} className="win-row">
              {w.fabricId && <img src={fabricPhoto(w.fabricId as never)} alt="" />}
              <span><b>Window {i + 1} · {w.room}</b>
                <span>{w.fabricId?.name}{w.sheerFabricId ? ` + ${w.sheerFabricId.name}` : ''}</span>
                <span>{PRODUCT[w.product]} · {w.style.replace('_', ' ')} · {LINING[w.lining] ?? w.lining} · {w.widthCm} × {w.heightCm} cm</span>
                <b className="win-price">{rupees(w.total)}</b></span>
            </div>
          )) : <p className="muted">No quote yet. Walk-in or WhatsApp lead.</p>}
          {lead.visits.length > 0 && <>
            <h2 className="lp-h">Visits</h2>
            {lead.visits.map((v) => <div key={v._id} className="visit-row"><b>{v.date}</b><span>{v.startTime ?? v.slot} · {v.type}</span><span className={`st ${v.status === 'done' ? 'green' : v.status === 'requested' ? 'orange' : 'blue'}`}>{v.status}</span></div>)}
          </>}
        </section>
        <section>
          <h2 className="lp-h">Chat with the AI stylist</h2>
          {lead.chat.length ? (
            <div className="chat-log">{lead.chat.slice(-8).map((m, i) => <div key={i} className={m.role === 'user' ? 'cl-user' : 'cl-ai'}>{m.role === 'assistant' && <b>AI · </b>}{m.text}</div>)}</div>
          ) : <p className="muted">No chat for this lead.</p>}
          <h2 className="lp-h">Notes</h2>
          <textarea className="notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Call notes, preferences…" />
          {notes !== (lead.notes ?? '') && <button type="button" className="btn grey small" onClick={() => patch({ notes }, 'Notes saved')}>Save notes</button>}
        </section>
      </div>

      <section className="reply-card" aria-label="Suggested reply">
        <div className="ai-head"><Spark size={15} /><b>Suggested reply</b>
          <span className="reply-opts">
            <Seg size="sm" label="Goal" options={[['book_visit', 'Book visit'], ['send_quote', 'Quote'], ['follow_up', 'Follow up']] as const} value={goal} onChange={setGoal} />
            <Seg size="sm" label="Language" options={[['en', 'English'], ['gu', 'ગુજરાતી'], ['hi', 'हिन्दी']] as const} value={lang} onChange={setLang} />
          </span>
        </div>
        <textarea className={`reply-text ${lang}`} rows={3} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Press “Write reply”. You can edit it before sending." lang={lang} />
        <div className="row gap-10">
          <button type="button" className="btn grey" onClick={draft} disabled={replyBusy}>{replyBusy ? 'Writing…' : reply ? 'Write again' : 'Write reply'}</button>
          <a className={`btn primary${reply ? '' : ' disabled'}`} aria-disabled={!reply} href={reply ? wa : undefined} target="_blank" rel="noreferrer"
            onClick={() => reply && lead.status === 'new' && patch({ status: 'called' }, 'Marked as contacted')}><Chat size={15} /> Send on WhatsApp</a>
          {reply && <button type="button" className="btn line" onClick={() => navigator.clipboard?.writeText(reply).then(() => { setSaved('Copied'); setTimeout(() => setSaved(null), 1500); })}>Copy</button>}
        </div>
      </section>
      {error && <p className="err">{error}</p>}
      {booking && <BookVisit lead={lead} onClose={() => setBooking(false)} onBooked={() => { setBooking(false); setSaved('Visit booked'); void load(); onChanged(); }} />}
    </div>
  );
}
