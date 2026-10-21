import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { ApiError, post } from '../../lib/api';
import { rupees } from '../../lib/format';
import type { EstimateWindow } from '../../hooks/useEstimate';

interface Props { windows: EstimateWindow[]; total: number | null; onClose: () => void; onDone: () => void }

/** Last step: who the quote is for. Creates the quote and opens its page. */
export function QuoteForm({ windows, total, onClose, onDone }: Props) {
  const nav = useNavigate();
  const dialog = useRef<HTMLDialogElement>(null);
  const [f, setF] = useState({ name: '', phone: '', area: '', language: 'en', wantsVisit: true, whatsapp: true, terms: false });
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { dialog.current?.showModal(); }, []);
  const set = (k: keyof typeof f) => (v: string | boolean) => setF((s) => ({ ...s, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null); setFields({});
    try {
      const phone = f.phone.replace(/[\s-]/g, '');
      const r = await post<{ publicToken: string }>('/quotes', {
        customer: { name: f.name, phone: /^\d{10}$/.test(phone) ? `+91${phone}` : phone, area: f.area || undefined, language: f.language },
        windows, source: 'website', wantsVisit: f.wantsVisit, consent: { whatsapp: f.whatsapp, terms: f.terms },
      });
      onDone();
      nav(`/quote/${r.publicToken}${f.wantsVisit ? '?visit=1' : ''}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        const flat: Record<string, string> = {};
        for (const [k, v] of Object.entries(err.fields ?? {})) flat[k.replace(/^(customer|consent)\./, '')] = v;
        setFields(flat);
      } else setError('Could not reach the server. Please try again.');
    } finally { setBusy(false); }
  }

  return (
    <dialog ref={dialog} className="sheet" onClose={onClose} aria-labelledby="qf-title">
      <form onSubmit={submit} noValidate>
        <div className="sheet-head">
          <h2 id="qf-title">Get your quote</h2>
          <button type="button" className="x-btn" aria-label="Close" onClick={() => dialog.current?.close()}>×</button>
        </div>
        <p className="muted">{windows.length} window{windows.length > 1 ? 's' : ''} · estimate <b className="ink">{rupees(total)}</b>, stitched and fitted. We save it and send you a link.</p>
        <label className="field">Your name
          <input value={f.name} onChange={(e) => set('name')(e.target.value)} autoComplete="name" aria-invalid={!!fields.name} required />
          {fields.name && <small className="err">{fields.name}</small>}
        </label>
        <div className="field-row">
          <label className="field">Mobile number
            <input value={f.phone} onChange={(e) => set('phone')(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="98xxxxxxxx" aria-invalid={!!fields.phone} required />
            {fields.phone && <small className="err">{fields.phone}</small>}
          </label>
          <label className="field">Area in Rajkot
            <input value={f.area} onChange={(e) => set('area')(e.target.value)} placeholder="e.g. Kalawad Road" />
          </label>
        </div>
        <label className="field">Language for messages
          <select value={f.language} onChange={(e) => set('language')(e.target.value)}>
            <option value="en">English</option><option value="gu">ગુજરાતી</option><option value="hi">हिन्दी</option>
          </select>
        </label>
        <label className="check"><input type="checkbox" checked={f.wantsVisit} onChange={(e) => set('wantsVisit')(e.target.checked)} />Book a free measurement visit too</label>
        <label className="check"><input type="checkbox" checked={f.whatsapp} onChange={(e) => set('whatsapp')(e.target.checked)} />Send me the quote on WhatsApp</label>
        <label className="check"><input type="checkbox" checked={f.terms} onChange={(e) => set('terms')(e.target.checked)} aria-invalid={!!fields.terms} />I understand this is an estimate; the final price is confirmed after the visit.</label>
        {fields.terms && <small className="err">{fields.terms}</small>}
        {error && !Object.keys(fields).length && <p className="err" role="alert">{error}</p>}
        <button className="pill pill-lg wide" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save my quote'}</button>
        <p className="fine">We use your number only for this quote and visit.</p>
      </form>
    </dialog>
  );
}
