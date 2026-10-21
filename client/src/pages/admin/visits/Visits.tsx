import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, post } from '../../../lib/api';
import { Spark } from '../../../components/Icons';
import { AdminTop, Sheet, addDays, dayLabel, errText, ist } from '../shared';
import '../../../styles/studio.css';

interface Visit { _id: string; type: 'measure' | 'fitting' | 'samples'; date: string; slot?: string; startTime?: string; durationMin?: number; status: string;
  customer: { name: string; phone: string }; address?: { area?: string; line1?: string }; assignedTo?: { _id: string; name: string } | null; notes?: string; windowsCount?: number }
interface Plan { note: string; minutesSaved: number; km: number; samples: string[]; unknownAreas: string[]; stops: { order: number; _id: string; name: string; area: string | null; startTime: string | null; slot: string; type: string }[] }
const HOURS = Array.from({ length: 11 }, (_, i) => 9 + i); // 9 am – 7 pm
const PH = 56;
const COLOR: Record<string, string> = { measure: 'blue', fitting: 'green', samples: 'orange' };
const SLOT_START: Record<string, string> = { morning: '10:00', afternoon: '13:00', evening: '16:00' };

export function Visits() {
  const [from, setFrom] = useState(ist(0));
  const to = addDays(from, 6);
  const [data, setData] = useState<{ items: Visit[]; needTime: number } | null>(null);
  const [day, setDay] = useState(ist(0));
  const [plan, setPlan] = useState<Plan | null>(null);
  const [open, setOpen] = useState<Visit | null>(null);
  const [team, setTeam] = useState<{ _id: string; name: string; role: string }[]>([]);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(() => api<{ items: Visit[]; needTime: number }>(`/admin/visits?from=${from}&to=${to}`).then(setData).catch((e) => setErr(errText(e))), [from, to]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { api<{ items: typeof team }>('/admin/team').then((r) => setTeam(r.items)).catch(() => {}); }, []);
  useEffect(() => { setPlan(null); post<Plan>('/admin/visits/route-plan', { date: day }).then(setPlan).catch(() => {}); }, [day, data]);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(from, i)), [from]);
  const top = (v: Visit) => { const t = v.startTime ?? SLOT_START[v.slot ?? 'morning']; const [h, m] = t.split(':').map(Number); return (h - 9 + m / 60) * PH; };

  return (
    <div className="visits">
      <AdminTop title="Visits and fitting" sub="Measurement visits, sample drops and fittings">
        <div className="row gap-10">
          <button type="button" className="btn line" onClick={() => setFrom(addDays(from, -7))}>‹ Week</button>
          <button type="button" className="btn line" onClick={() => { setFrom(ist(0)); setDay(ist(0)); }}>Today</button>
          <button type="button" className="btn line" onClick={() => setFrom(addDays(from, 7))}>Week ›</button>
        </div>
      </AdminTop>
      <div className="visits-body">
        <div className="cal">
          <div className="cal-legend"><b>{dayLabel(from)} – {dayLabel(to)}</b>{!!data?.needTime && <span className="st orange">{data.needTime} waiting for a time</span>}
            <span className="legend"><i className="dot blue" />Measure<i className="dot green" />Fitting<i className="dot orange" />Samples</span></div>
          <div className="cal-grid" style={{ ['--ph' as string]: `${PH}px` }}>
            <div className="cal-hours">{HOURS.map((h) => <span key={h} style={{ top: (h - 9) * PH }}>{h <= 12 ? h : h - 12} {h < 12 ? 'am' : 'pm'}</span>)}</div>
            {days.map((d) => (
              <div key={d} className={`cal-day${d === day ? ' sel' : ''}${d === ist(0) ? ' today' : ''}`}>
                <button type="button" className="cal-head" onClick={() => setDay(d)} aria-pressed={d === day}>{dayLabel(d)}</button>
                <div className="cal-col" style={{ height: HOURS.length * PH }}>
                  {data?.items.filter((v) => v.date === d).map((v) => (
                    <button key={v._id} type="button" className={`vblock ${COLOR[v.type]}${v.status === 'requested' ? ' req' : ''}${v.status === 'done' ? ' done' : ''}`}
                      style={{ top: top(v), height: Math.max(40, ((v.durationMin ?? 60) / 60) * PH - 4) }} onClick={() => setOpen(v)}>
                      <b>{v.customer.name}</b><span>{v.startTime ?? `${v.slot} (no time)`} · {v.address?.area ?? ''}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          {err && <p className="err">{err}</p>}
        </div>
        <aside className="day-side">
          <b className="side-title">{dayLabel(day)}</b>
          {plan ? (<>
            <section className="ai-card"><div className="ai-head"><Spark size={16} /><b>Route plan</b><span className="ai-note">{plan.km ? `${plan.km} km` : ''}</span></div><p>{plan.note}</p>
              {plan.unknownAreas.length > 0 && <p className="fine">Unknown areas (placed last): {plan.unknownAreas.join(', ')}</p>}</section>
            <ol className="stops">{plan.stops.map((s) => <li key={s._id}><span className={`num ${COLOR[s.type]}`}>{s.order}</span><span><b>{s.startTime ?? s.slot} · {s.name}</b><span className="muted">{s.area ?? 'no area'} · {s.type}</span></span></li>)}</ol>
            {plan.samples.length > 0 && <section className="side-card"><b>Samples to carry</b><span className="muted">From the customers’ designs</span><ul className="samples">{plan.samples.map((s) => <li key={s}>{s}</li>)}</ul></section>}
            <p className="fine">Distances use rough area locations until map addresses are added.</p>
          </>) : <p className="muted">Loading…</p>}
        </aside>
      </div>
      {open && <VisitSheet v={open} team={team} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); void load(); }} />}
    </div>
  );
}

function VisitSheet({ v, team, onClose, onSaved }: { v: Visit; team: { _id: string; name: string; role: string }[]; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ date: v.date, startTime: v.startTime ?? SLOT_START[v.slot ?? 'morning'], assignedTo: v.assignedTo?._id ?? '', notes: v.notes ?? '' });
  const [msg, setMsg] = useState<string | null>(null);
  async function save(extra: Record<string, unknown> = {}) {
    try { await api(`/admin/visits/${v._id}`, { method: 'PATCH', body: JSON.stringify({ date: f.date, startTime: f.startTime, assignedTo: f.assignedTo || null, notes: f.notes, ...extra }) }); onSaved(); }
    catch (e) { setMsg(errText(e)); }
  }
  return (
    <Sheet title={`${v.type === 'measure' ? 'Measurement visit' : v.type === 'fitting' ? 'Fitting' : 'Sample drop'} · ${v.customer.name}`} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <p className="muted">{v.customer.phone} · {[v.address?.line1, v.address?.area].filter(Boolean).join(', ')}{v.windowsCount ? ` · ${v.windowsCount} windows` : ''} · <b className="ink">{v.status}</b></p>
        <div className="field-row">
          <label className="field">Date<input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
          <label className="field">Time<input type="time" step={900} value={f.startTime} onChange={(e) => setF({ ...f, startTime: e.target.value })} /></label>
        </div>
        <label className="field">Who goes<select value={f.assignedTo} onChange={(e) => setF({ ...f, assignedTo: e.target.value })}><option value="">Not assigned</option>{team.map((t) => <option key={t._id} value={t._id}>{t.name} ({t.role})</option>)}</select></label>
        <label className="field">Notes<textarea className="notes" rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="e.g. Window 1 is 186 cm, not 180" /></label>
        {msg && <p className="err">{msg}</p>}
        <div className="row gap-10">
          <button type="submit" className="btn primary">{v.status === 'requested' ? 'Confirm time' : 'Save'}</button>
          {v.status !== 'done' && <button type="button" className="btn grey" onClick={() => save({ status: 'done' })}>Mark done</button>}
          {v.status !== 'cancelled' && <button type="button" className="btn line danger" onClick={() => save({ status: 'cancelled' })}>Cancel visit</button>}
          <a className="btn line" href={`tel:${v.customer.phone}`}>Call</a>
        </div>
      </form>
    </Sheet>
  );
}
