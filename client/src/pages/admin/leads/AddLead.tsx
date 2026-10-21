import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { ApiError, post } from '../../../lib/api';

export function AddLead({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', phone: '', area: '', language: 'gu', source: 'walk_in', need: '', notes: '' });
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { ref.current?.showModal(); }, []);

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setErr({});
    try {
      const phone = f.phone.replace(/[\s-]/g, '');
      const lead = await post<{ _id: string }>('/admin/leads', {
        customer: { name: f.name, phone: /^\d{10}$/.test(phone) ? `+91${phone}` : phone, area: f.area || undefined, language: f.language },
        source: f.source, need: f.need || undefined, notes: f.notes || undefined,
      });
      onAdded(); nav(`/admin/leads/${lead._id}`);
    } catch (e2) {
      const fields: Record<string, string> = {};
      if (e2 instanceof ApiError) for (const [k, v] of Object.entries(e2.fields ?? {})) fields[k.replace('customer.', '')] = v;
      setErr(Object.keys(fields).length ? fields : { _: (e2 as Error).message });
    } finally { setBusy(false); }
  }
  return (
    <dialog ref={ref} className="sheet" onClose={onClose} aria-labelledby="al-title">
      <form onSubmit={submit} noValidate>
        <div className="sheet-head"><h2 id="al-title">New lead</h2><button type="button" className="x-btn" aria-label="Close" onClick={() => ref.current?.close()}>×</button></div>
        <div className="field-row">
          <label className="field">Name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-invalid={!!err.name} />{err.name && <small className="err">{err.name}</small>}</label>
          <label className="field">Mobile<input value={f.phone} inputMode="tel" onChange={(e) => setF({ ...f, phone: e.target.value })} aria-invalid={!!err.phone} />{err.phone && <small className="err">{err.phone}</small>}</label>
        </div>
        <div className="field-row">
          <label className="field">Came by<select value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })}><option value="walk_in">Walk-in</option><option value="call">Phone call</option><option value="whatsapp">WhatsApp</option></select></label>
          <label className="field">Language<select value={f.language} onChange={(e) => setF({ ...f, language: e.target.value })}><option value="gu">ગુજરાતી</option><option value="hi">हिन्दी</option><option value="en">English</option></select></label>
        </div>
        <label className="field">Area<input value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })} placeholder="e.g. Mavdi" /></label>
        <label className="field">What do they need?<input value={f.need} onChange={(e) => setF({ ...f, need: e.target.value })} placeholder="e.g. Blinds for office, 3 windows" /></label>
        <label className="field">Notes<textarea className="notes" rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></label>
        {err._ && <p className="err">{err._}</p>}
        <button className="pill pill-lg wide" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Add lead'}</button>
      </form>
    </dialog>
  );
}
