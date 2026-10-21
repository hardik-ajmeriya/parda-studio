import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError, api, post } from '../../../lib/api';
import type { LeadDetail } from './types';

const ist = (days: number) => new Date(Date.now() + days * 864e5 + 5.5 * 3600e3).toISOString().slice(0, 10);

export function BookVisit({ lead, onClose, onBooked }: { lead: LeadDetail; onClose: () => void; onBooked: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [team, setTeam] = useState<{ _id: string; name: string; role: string }[]>([]);
  const [f, setF] = useState({ date: ist(1), startTime: '11:00', durationMin: 60, area: lead.customer.area ?? '', line1: '', assignedTo: '' });
  const [err, setErr] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { ref.current?.showModal(); api<{ items: typeof team }>('/admin/team').then((r) => setTeam(r.items)).catch(() => {}); }, []);

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setErr({}); setMsg(null);
    try {
      await post('/admin/visits', {
        type: 'measure', leadId: lead._id, quoteId: lead.quote?._id, customer: { name: lead.customer.name, phone: lead.customer.phone },
        date: f.date, startTime: f.startTime, durationMin: Number(f.durationMin), assignedTo: f.assignedTo || undefined,
        address: { area: f.area, line1: f.line1 || undefined },
      });
      onBooked();
    } catch (e2) {
      if (e2 instanceof ApiError) { setMsg(e2.message); setErr(e2.fields ?? {}); } else setMsg('Could not save');
    } finally { setBusy(false); }
  }

  return (
    <dialog ref={ref} className="sheet" onClose={onClose} aria-labelledby="bv-title">
      <form onSubmit={submit} noValidate>
        <div className="sheet-head"><h2 id="bv-title">Book a visit</h2><button type="button" className="x-btn" aria-label="Close" onClick={() => ref.current?.close()}>×</button></div>
        <p className="muted">Measurement visit for {lead.customer.name}.</p>
        <div className="field-row">
          <label className="field">Date<input type="date" value={f.date} min={ist(0)} onChange={(e) => setF({ ...f, date: e.target.value })} aria-invalid={!!err.date} />{err.date && <small className="err">{err.date}</small>}</label>
          <label className="field">Time<input type="time" value={f.startTime} step={900} onChange={(e) => setF({ ...f, startTime: e.target.value })} /></label>
        </div>
        <div className="field-row">
          <label className="field">Area<input value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })} aria-invalid={!!err['address.area']} />{err['address.area'] && <small className="err">{err['address.area']}</small>}</label>
          <label className="field">How long<select value={f.durationMin} onChange={(e) => setF({ ...f, durationMin: Number(e.target.value) })}>{[30, 60, 90, 120].map((m) => <option key={m} value={m}>{m} min</option>)}</select></label>
        </div>
        <label className="field">House and street<input value={f.line1} onChange={(e) => setF({ ...f, line1: e.target.value })} placeholder="Optional" /></label>
        <label className="field">Who goes<select value={f.assignedTo} onChange={(e) => setF({ ...f, assignedTo: e.target.value })}><option value="">Decide later</option>{team.map((t) => <option key={t._id} value={t._id}>{t.name} ({t.role})</option>)}</select></label>
        {msg && <p className="err" role="alert">{msg}</p>}
        <button className="pill pill-lg wide" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Book visit'}</button>
      </form>
    </dialog>
  );
}
