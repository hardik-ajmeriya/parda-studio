import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { api, post } from '../../../lib/api';
import { useAuth } from '../../../lib/auth';
import { Spark, Chat } from '../../../components/Icons';
import { AdminTop, Sheet, addDays, dayLabel, errText, fieldErrors, ist, waNumber } from '../shared';
import '../../../styles/studio.css';

type VType = 'measure' | 'fitting' | 'samples';
interface Visit {
  _id: string; type: VType; date: string; slot?: string; startTime?: string; durationMin?: number; status: string;
  customer: { name: string; phone: string }; address?: { area?: string; line1?: string; city?: string }; assignedTo?: { _id: string; name: string } | null;
  notes?: string; windowsCount?: number; needs?: string[]; leadId?: string; quoteId?: { _id: string; number: string; publicToken: string } | null; orderId?: { _id: string; number: string } | null;
}
interface Plan { note: string; minutesSaved: number; km: number; samples: string[]; unknownAreas: string[]; stops: { order: number; _id: string; name: string; area: string | null; startTime: string | null; slot: string; type: string }[] }
interface Member { _id: string; name: string; role: string }

const HOURS = Array.from({ length: 11 }, (_, i) => 9 + i); // 9 am – 7 pm
const PH = 56;
const COLOR: Record<VType, string> = { measure: 'blue', fitting: 'green', samples: 'orange' };
const TYPE_LABEL: Record<VType, string> = { measure: 'Measurement visit', fitting: 'Fitting', samples: 'Sample drop' };
const SLOT_START: Record<string, string> = { morning: '10:00', afternoon: '13:00', evening: '16:00' };
const hhmm = (h: number) => `${String(h).padStart(2, '0')}:00`;
const time12 = (t?: string) => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
const mapsLink = (v: Visit) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([v.address?.line1, v.address?.area, v.address?.city ?? 'Rajkot'].filter(Boolean).join(', '))}`;

export function Visits() {
  const { user } = useAuth();
  const fitter = user?.role === 'fitter';
  const [from, setFrom] = useState(ist(0));
  const to = addDays(from, 6);
  const [view, setView] = useState<'week' | 'list'>(() => (fitter || window.innerWidth < 860 ? 'list' : 'week'));
  const [who, setWho] = useState('');
  const [data, setData] = useState<{ items: Visit[]; needTime: number } | null>(null);
  const [day, setDay] = useState(ist(0));
  const [plan, setPlan] = useState<Plan | null>(null);
  const [open, setOpen] = useState<Visit | null>(null);
  const [creating, setCreating] = useState<{ date: string; startTime: string } | null>(null);
  const [team, setTeam] = useState<Member[]>([]);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(() => api<{ items: Visit[]; needTime: number }>(`/admin/visits?${new URLSearchParams({ from, to, ...(who ? { assignedTo: who } : {}) })}`)
    .then((d) => { setData(d); setErr(null); }).catch((e) => setErr(errText(e))), [from, to, who]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (!fitter) api<{ items: Member[] }>('/admin/team').then((r) => setTeam(r.items)).catch(() => {}); }, [fitter]);
  useEffect(() => { setPlan(null); post<Plan>('/admin/visits/route-plan', { date: day, ...(who ? { assignedTo: who } : {}) }).then(setPlan).catch(() => {}); }, [day, data, who]);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(from, i)), [from]);
  const waiting = data?.items.filter((v) => v.status === 'requested') ?? [];
  const top = (v: Visit) => { const [h, m] = (v.startTime ?? SLOT_START[v.slot ?? 'morning']).split(':').map(Number); return (h - 9 + m / 60) * PH; };

  return (
    <div className="visits">
      <AdminTop title={fitter ? 'My visits' : 'Visits and fitting'} sub={fitter ? 'Your measurement visits and fittings' : 'Measurement visits, sample drops and fittings'}>
        <div className="row gap-10 wrap-row">
          {!fitter && <select className="who" value={who} onChange={(e) => setWho(e.target.value)} aria-label="Show visits for"><option value="">Everyone</option>{team.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}</select>}
          <div className="seg seg-sm" role="radiogroup" aria-label="View">
            <button type="button" role="radio" aria-checked={view === 'week'} onClick={() => setView('week')}>Week</button>
            <button type="button" role="radio" aria-checked={view === 'list'} onClick={() => setView('list')}>List</button>
          </div>
          <button type="button" className="btn line" onClick={() => setFrom(addDays(from, -7))} aria-label="Previous week">‹</button>
          <button type="button" className="btn line" onClick={() => { setFrom(ist(0)); setDay(ist(0)); }}>Today</button>
          <button type="button" className="btn line" onClick={() => setFrom(addDays(from, 7))} aria-label="Next week">›</button>
          {!fitter && <button type="button" className="btn primary" onClick={() => setCreating({ date: day, startTime: '11:00' })}>+ New visit</button>}
        </div>
      </AdminTop>

      <div className="visits-body">
        <div className="cal">
          <div className="cal-legend"><b>{dayLabel(from)} – {dayLabel(to)}</b>
            <span className="legend"><i className="dot blue" />Measure<i className="dot green" />Fitting<i className="dot orange" />Samples</span></div>

          {waiting.length > 0 && (
            <div className="waiting" role="region" aria-label="Waiting for a time">
              <b>Waiting for a time · {waiting.length}</b>
              {waiting.map((v) => <button key={v._id} type="button" className="wait-chip" onClick={() => setOpen(v)}>{v.customer.name} · {dayLabel(v.date)} {v.slot}</button>)}
            </div>
          )}

          {view === 'week' ? (
            <div className="cal-grid" style={{ ['--ph' as string]: `${PH}px` }}>
              <div className="cal-hours">{HOURS.map((h) => <span key={h} style={{ top: (h - 9) * PH }}>{h <= 12 ? h : h - 12} {h < 12 ? 'am' : 'pm'}</span>)}</div>
              {days.map((d) => (
                <div key={d} className={`cal-day${d === day ? ' sel' : ''}${d === ist(0) ? ' today' : ''}`}>
                  <button type="button" className="cal-head" onClick={() => setDay(d)} aria-pressed={d === day}>{dayLabel(d)}</button>
                  <div className="cal-col" style={{ height: HOURS.length * PH }}>
                    {!fitter && d >= ist(0) && HOURS.map((h) => (
                      <button key={h} type="button" className="slot-btn" style={{ top: (h - 9) * PH, height: PH }} aria-label={`New visit ${dayLabel(d)} ${hhmm(h)}`}
                        onClick={() => setCreating({ date: d, startTime: hhmm(h) })} />
                    ))}
                    {data?.items.filter((v) => v.date === d).map((v) => (
                      <button key={v._id} type="button" className={`vblock ${COLOR[v.type]}${v.status === 'requested' ? ' req' : ''}${v.status === 'done' ? ' done' : ''}`}
                        style={{ top: top(v), height: Math.max(40, ((v.durationMin ?? 60) / 60) * PH - 4) }} onClick={() => setOpen(v)}>
                        <b>{v.customer.name}</b><span>{v.startTime ? time12(v.startTime) : `${v.slot}, no time yet`} · {v.address?.area ?? ''}</span>
                        {v.assignedTo && <span>{v.assignedTo.name}</span>}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="vlist">
              {days.map((d) => {
                const list = data?.items.filter((v) => v.date === d) ?? [];
                return (
                  <section key={d} className={d === day ? 'sel' : ''}>
                    <button type="button" className="vlist-day" onClick={() => setDay(d)}>{dayLabel(d)}{d === ist(0) && ' · Today'}<span>{list.length || ''}</span></button>
                    {list.length === 0 ? <p className="muted small">No visits.</p> : list.map((v) => (
                      <button key={v._id} type="button" className={`vrow ${COLOR[v.type]}`} onClick={() => setOpen(v)}>
                        <b>{v.startTime ? time12(v.startTime) : v.slot}</b>
                        <span><b>{v.customer.name}</b><span className="muted">{TYPE_LABEL[v.type]} · {v.address?.area ?? 'no area'}{v.assignedTo ? ` · ${v.assignedTo.name}` : ''}</span></span>
                        <span className={`st ${v.status === 'done' ? 'green' : v.status === 'requested' ? 'orange' : 'blue'}`}>{v.status === 'requested' ? 'needs time' : v.status}</span>
                      </button>
                    ))}
                  </section>
                );
              })}
            </div>
          )}
          {err && <p className="err">{err}</p>}
        </div>

        <aside className="day-side">
          <b className="side-title">{dayLabel(day)}</b>
          {plan ? (<>
            <section className="ai-card"><div className="ai-head"><Spark size={16} /><b>Route plan</b><span className="ai-note">{plan.km ? `${plan.km} km` : ''}</span></div><p>{plan.note}</p>
              {plan.unknownAreas.length > 0 && <p className="fine">Unknown areas (placed last): {plan.unknownAreas.join(', ')}</p>}</section>
            <ol className="stops">{plan.stops.map((s) => <li key={s._id}><span className={`num ${COLOR[s.type as VType]}`}>{s.order}</span><span><b>{s.startTime ? time12(s.startTime) : s.slot} · {s.name}</b><span className="muted">{s.area ?? 'no area'} · {s.type}</span></span></li>)}</ol>
            {plan.stops.length > 1 && <a className="btn line small" target="_blank" rel="noreferrer"
              href={`https://www.google.com/maps/dir/${plan.stops.map((s) => encodeURIComponent(`${s.area ?? ''}, Rajkot`)).join('/')}`}>Open route in Google Maps</a>}
            {plan.samples.length > 0 && <section className="side-card"><b>Samples to carry</b><span className="muted">From the customers’ designs</span><ul className="samples">{plan.samples.map((s) => <li key={s}>{s}</li>)}</ul></section>}
            <p className="fine">Order uses rough area locations until map addresses are added.</p>
          </>) : <p className="muted">Loading…</p>}
        </aside>
      </div>
      {open && <VisitSheet v={open} team={team} fitter={fitter} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); void load(); }} />}
      {creating && <NewVisit start={creating} team={team} onClose={() => setCreating(null)} onSaved={() => { setCreating(null); void load(); }} />}
    </div>
  );
}

function VisitSheet({ v, team, fitter, onClose, onSaved }: { v: Visit; team: Member[]; fitter: boolean; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ date: v.date, startTime: v.startTime ?? SLOT_START[v.slot ?? 'morning'], durationMin: v.durationMin ?? 60, assignedTo: v.assignedTo?._id ?? '', notes: v.notes ?? '' });
  const [msg, setMsg] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const confirmText = `Hi ${v.customer.name.split(' ')[0]}, your ${TYPE_LABEL[v.type].toLowerCase()} with Parda Studio is on ${dayLabel(f.date)} at ${time12(f.startTime)}. Reply here to change it.`;

  async function save(extra: Record<string, unknown> = {}, close = true) {
    try {
      const body = fitter ? { notes: f.notes, ...extra } : { date: f.date, startTime: f.startTime, durationMin: Number(f.durationMin), assignedTo: f.assignedTo || null, notes: f.notes, ...extra };
      const r = await api<{ warnings?: string[] }>(`/admin/visits/${v._id}`, { method: 'PATCH', body: JSON.stringify(body) });
      if (r.warnings?.length) { setWarnings(r.warnings); setMsg('Saved, but check the clash below.'); return; }
      if (close) onSaved(); else setMsg('Saved');
    } catch (e) { setMsg(errText(e)); }
  }
  return (
    <Sheet title={`${TYPE_LABEL[v.type]} · ${v.customer.name}`} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <p className="muted">{v.customer.phone} · {[v.address?.line1, v.address?.area].filter(Boolean).join(', ') || 'no address'}{v.windowsCount ? ` · ${v.windowsCount} window${v.windowsCount === 1 ? "" : "s"}` : ''}{v.needs?.length ? ` · ${v.needs.join(', ')}` : ''} · <b className="ink">{v.status}</b></p>
        <div className="row gap-10 links-row">
          {v.leadId && !fitter && <Link className="btn line small" to={`/admin/leads/${v.leadId}`}>Lead</Link>}
          {v.quoteId && !fitter && <Link className="btn line small" to={`/admin/quotes/${v.quoteId._id}`}>Quote {v.quoteId.number}</Link>}
          {v.orderId && !fitter && <Link className="btn line small" to={`/admin/orders?open=${v.orderId._id}`}>Order {v.orderId.number}</Link>}
          <a className="btn line small" href={`tel:${v.customer.phone}`}>Call</a>
          <a className="btn line small" href={mapsLink(v)} target="_blank" rel="noreferrer">Directions</a>
        </div>
        {!fitter && <>
          <div className="field-row">
            <label className="field">Date<input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
            <label className="field">Time<input type="time" step={900} value={f.startTime} onChange={(e) => setF({ ...f, startTime: e.target.value })} /></label>
            <label className="field">How long<select value={f.durationMin} onChange={(e) => setF({ ...f, durationMin: Number(e.target.value) })}>{[30, 60, 90, 120, 180].map((m) => <option key={m} value={m}>{m} min</option>)}</select></label>
          </div>
          <label className="field">Who goes<select value={f.assignedTo} onChange={(e) => setF({ ...f, assignedTo: e.target.value })}><option value="">Not assigned</option>{team.map((t) => <option key={t._id} value={t._id}>{t.name} ({t.role})</option>)}</select></label>
        </>}
        <label className="field">Notes<textarea className="notes" rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="e.g. Window 1 is 186 cm, not 180" /></label>
        {warnings.map((w) => <p key={w} className="warn-box">{w}</p>)}
        {msg && <p className={msg.startsWith('Saved') ? 'saved' : 'err'}>{msg}</p>}
        <div className="row gap-10">
          {!fitter && <button type="submit" className="btn primary">{v.status === 'requested' ? 'Confirm time' : 'Save'}</button>}
          {fitter && <button type="button" className="btn grey" onClick={() => save({}, false)}>Save notes</button>}
          {v.status !== 'done' && v.status !== 'cancelled' && <button type="button" className="btn grey" onClick={() => save({ status: 'done' })}>Mark done</button>}
          {!fitter && v.status !== 'cancelled' && v.status !== 'done' && <button type="button" className="btn line danger" onClick={() => { if (window.confirm('Cancel this visit?')) void save({ status: 'cancelled' }); }}>Cancel visit</button>}
          {!fitter && <a className="btn line" href={`https://wa.me/${waNumber(v.customer.phone)}?text=${encodeURIComponent(confirmText)}`} target="_blank" rel="noreferrer"><Chat size={15} /> Send confirmation</a>}
        </div>
        {v.type === 'measure' && v.status === 'done' && v.quoteId && !fitter && <p className="fine">Next: enter the measured sizes in <Link to={`/admin/quotes/${v.quoteId._id}`}>quote {v.quoteId.number}</Link>.</p>}
      </form>
    </Sheet>
  );
}

interface Pick { kind: 'lead' | 'order'; id: string; name: string; phone: string; area?: string; label: string; quoteId?: string }

function NewVisit({ start, team, onClose, onSaved }: { start: { date: string; startTime: string }; team: Member[]; onClose: () => void; onSaved: () => void }) {
  const [type, setType] = useState<VType>('measure');
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Pick[]>([]);
  const [pick, setPick] = useState<Pick | null>(null);
  const [f, setF] = useState({ name: '', phone: '', area: '', line1: '', date: start.date, startTime: start.startTime, durationMin: 60, assignedTo: '', notes: '' });
  const [err, setErr] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[] | null>(null);

  useEffect(() => { setF((s) => ({ ...s, durationMin: type === 'fitting' ? 90 : type === 'samples' ? 30 : 60 })); setPick(null); }, [type]);
  useEffect(() => {
    const t = setTimeout(async () => {
      try {
        if (type === 'fitting') {
          const r = await api<{ items: { _id: string; number: string; customer: { name: string; phone?: string; area?: string }; stage: string }[] }>('/admin/orders');
          setFound(r.items.filter((o) => !q || o.customer.name.toLowerCase().includes(q.toLowerCase()) || o.number.toLowerCase().includes(q.toLowerCase()))
            .map((o) => ({ kind: 'order', id: o._id, name: o.customer.name, phone: o.customer.phone ?? '', area: o.customer.area, label: `${o.number} · ${o.stage.replace(/_/g, ' ')}` })));
        } else {
          const r = await api<{ items: { _id: string; customer: { name: string; phone: string; area?: string }; need?: string; quoteId?: { _id: string; number: string } | null }[] }>(`/admin/leads?${new URLSearchParams({ q, limit: '8' })}`);
          setFound(r.items.map((l) => ({ kind: 'lead', id: l._id, name: l.customer.name, phone: l.customer.phone, area: l.customer.area, label: l.quoteId ? l.quoteId.number : l.need ?? 'lead', quoteId: l.quoteId?._id })));
        }
      } catch { setFound([]); }
    }, 250);
    return () => clearTimeout(t);
  }, [q, type]);

  async function save() {
    setErr({}); setMsg(null);
    try {
      const body: Record<string, unknown> = { type, date: f.date, startTime: f.startTime, durationMin: Number(f.durationMin), assignedTo: f.assignedTo || undefined, notes: f.notes || undefined };
      if (pick?.kind === 'order') body.orderId = pick.id;
      if (pick?.kind === 'lead') { body.leadId = pick.id; if (pick.quoteId) body.quoteId = pick.quoteId; body.customer = { name: pick.name, phone: pick.phone }; }
      if (!pick) body.customer = { name: f.name, phone: /^\d{10}$/.test(f.phone) ? `+91${f.phone}` : f.phone };
      const area = f.area || pick?.area;
      if (area || f.line1) body.address = { area: area ?? '', line1: f.line1 || undefined };
      const r = await post<{ warnings?: string[] }>('/admin/visits', body);
      if (r.warnings?.length) setWarnings(r.warnings); else onSaved();
    } catch (e) { setErr(fieldErrors(e)); setMsg(errText(e)); }
  }

  return (
    <Sheet title="New visit" onClose={onClose}>
      {warnings ? (
        <div className="fp-tab"><p className="saved">Visit booked.</p>{warnings.map((w) => <p key={w} className="warn-box">{w}</p>)}<button type="button" className="btn primary" onClick={onSaved}>OK</button></div>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate>
          <div className="seg seg-sm" role="radiogroup" aria-label="Type">
            {(['measure', 'fitting', 'samples'] as VType[]).map((t) => <button key={t} type="button" role="radio" aria-checked={type === t} onClick={() => setType(t)}>{TYPE_LABEL[t]}</button>)}
          </div>
          <label className="field">{type === 'fitting' ? 'Which order?' : 'Which customer?'}
            <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setPick(null); }} placeholder={type === 'fitting' ? 'Name or order number' : 'Name, phone or area (or type a new customer below)'} />
          </label>
          {!pick && found.length > 0 && <div className="pick-list">{found.slice(0, 6).map((p) => <button key={p.id} type="button" onClick={() => { setPick(p); setF((s) => ({ ...s, area: p.area ?? s.area })); }}><b>{p.name}</b><span>{p.label}{p.area ? ` · ${p.area}` : ''}</span></button>)}</div>}
          {pick && <p className="picked">For <b>{pick.name}</b> · {pick.label} <button type="button" className="link-btn" onClick={() => setPick(null)}>change</button></p>}
          {!pick && type !== 'fitting' && <div className="field-row">
            <label className="field">New customer name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-invalid={!!err['customer.name']} /></label>
            <label className="field">Mobile<input value={f.phone} inputMode="tel" onChange={(e) => setF({ ...f, phone: e.target.value })} aria-invalid={!!err['customer.phone']} /></label>
          </div>}
          <div className="field-row">
            <label className="field">Area<input value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })} aria-invalid={!!err['address.area']} />{err['address.area'] && <small className="err">{err['address.area']}</small>}</label>
            <label className="field">House and street<input value={f.line1} onChange={(e) => setF({ ...f, line1: e.target.value })} placeholder="Optional" /></label>
          </div>
          <div className="field-row">
            <label className="field">Date<input type="date" value={f.date} min={ist(0)} onChange={(e) => setF({ ...f, date: e.target.value })} aria-invalid={!!err.date} />{err.date && <small className="err">{err.date}</small>}</label>
            <label className="field">Time<input type="time" step={900} value={f.startTime} onChange={(e) => setF({ ...f, startTime: e.target.value })} /></label>
            <label className="field">How long<select value={f.durationMin} onChange={(e) => setF({ ...f, durationMin: Number(e.target.value) })}>{[30, 60, 90, 120, 180].map((m) => <option key={m} value={m}>{m} min</option>)}</select></label>
          </div>
          <label className="field">Who goes<select value={f.assignedTo} onChange={(e) => setF({ ...f, assignedTo: e.target.value })}><option value="">Decide later</option>{team.map((t) => <option key={t._id} value={t._id}>{t.name} ({t.role})</option>)}</select></label>
          {msg && <p className="err">{msg}</p>}
          <button className="pill pill-lg wide" type="submit" disabled={type === 'fitting' && !pick}>Book visit</button>
        </form>
      )}
    </Sheet>
  );
}
