import { useEffect, useState, type FormEvent } from 'react';
import { api, post, setAccessToken } from '../../../lib/api';
import { useAuth } from '../../../lib/auth';
import { rupees } from '../../../lib/format';
import { AdminTop, errText, fieldErrors } from '../shared';
import '../../../styles/studio.css';

type Tab = 'prices' | 'shop' | 'team' | 'me';
interface Rules { stitching: Record<string, number>; fullness: Record<string, number>; liningPerMetre: Record<string, number>; hardwarePerFt: Record<string, number>;
  fittingPerWindow: number; hemAllowanceCm: number; gstPercent: number; roundTo: number }
const STYLE = { eyelet: 'Eyelet', pinch_pleat: 'Pinch pleat', ripple_fold: 'Ripple fold' } as Record<string, string>;
const LINING = { none: 'No lining', standard: 'Standard', dimout: 'Dim-out', blackout: 'Blackout' } as Record<string, string>;
const HW = { rod: 'Rod', track: 'Track', own: 'Customer’s own' } as Record<string, string>;

export function Settings() {
  const { user } = useAuth();
  const owner = user?.role === 'owner';
  const [tab, setTab] = useState<Tab>(owner ? 'prices' : 'me');
  const tabs: [Tab, string][] = [['prices', 'Price rules'], ['shop', 'Website'], ['team', 'Team'], ['me', 'My account']];
  return (
    <div>
      <AdminTop title="Settings" sub={owner ? 'Prices, website rules, team and your account' : 'Your account'} />
      <div className="settings">
        <div className="seg seg-sm" role="tablist" aria-label="Settings sections">
          {tabs.filter(([t]) => owner || t === 'me' || (t === 'prices' && user?.role === 'staff')).map(([t, l]) => <button key={t} type="button" role="tab" aria-selected={tab === t} aria-checked={tab === t} onClick={() => setTab(t)}>{l}</button>)}
        </div>
        {tab === 'prices' && <Prices canEdit={owner} />}
        {tab === 'shop' && owner && <Shop />}
        {tab === 'team' && owner && <Team meId={user?._id} />}
        {tab === 'me' && <Me />}
      </div>
    </div>
  );
}

function Num({ label, value, onChange, disabled, step }: { label: string; value: number; onChange: (n: number) => void; disabled?: boolean; step?: string }) {
  return <label className="num-field">{label}<input type="number" min={0} step={step ?? '1'} value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} /></label>;
}

function Prices({ canEdit }: { canEdit: boolean }) {
  const [r, setR] = useState<Rules | null>(null);
  const [example, setExample] = useState<{ window: string; total: number } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { api<{ rules: Rules; example: { window: string; total: number } }>('/admin/settings/pricing').then((x) => { setR(x.rules); setExample(x.example); }).catch((e) => setMsg(errText(e))); }, []);
  if (!r) return <p className="muted">{msg ?? 'Loading…'}</p>;
  const set = (group: keyof Rules, key: string | null, v: number) => setR((s) => s && (key ? { ...s, [group]: { ...(s[group] as Record<string, number>), [key]: v } } : { ...s, [group]: v }));
  async function save() {
    try { const x = await api<{ example: { window: string; total: number } }>('/admin/settings/pricing', { method: 'PUT', body: JSON.stringify(r) }); setExample(x.example); setMsg('Saved. New quotes use these prices now.'); }
    catch (e) { setMsg(errText(e)); }
  }
  return (
    <div className="set-grid">
      <section className="side-card"><b>Stitching (₹ per width of fabric)</b><div className="nums">{Object.keys(STYLE).map((k) => <Num key={k} label={STYLE[k]} value={r.stitching[k]} disabled={!canEdit} onChange={(v) => set('stitching', k, v)} />)}</div>
        <b>Fullness (fabric × window width)</b><div className="nums">{Object.keys(STYLE).map((k) => <Num key={k} label={STYLE[k]} step="0.1" value={r.fullness[k]} disabled={!canEdit} onChange={(v) => set('fullness', k, v)} />)}</div></section>
      <section className="side-card"><b>Lining (₹ per metre)</b><div className="nums">{['standard', 'dimout', 'blackout'].map((k) => <Num key={k} label={LINING[k]} value={r.liningPerMetre[k]} disabled={!canEdit} onChange={(v) => set('liningPerMetre', k, v)} />)}</div>
        <b>Rod or track (₹ per foot)</b><div className="nums">{['rod', 'track'].map((k) => <Num key={k} label={HW[k]} value={r.hardwarePerFt[k]} disabled={!canEdit} onChange={(v) => set('hardwarePerFt', k, v)} />)}</div></section>
      <section className="side-card"><b>Other</b><div className="nums">
        <Num label="Fitting per window (₹)" value={r.fittingPerWindow} disabled={!canEdit} onChange={(v) => set('fittingPerWindow', null, v)} />
        <Num label="Hem allowance (cm)" value={r.hemAllowanceCm} disabled={!canEdit} onChange={(v) => set('hemAllowanceCm', null, v)} />
        <Num label="GST %" value={r.gstPercent} disabled={!canEdit} onChange={(v) => set('gstPercent', null, v)} />
        <Num label="Round total to (₹)" value={r.roundTo} disabled={!canEdit} onChange={(v) => set('roundTo', null, v)} />
      </div></section>
      <section className="side-card example">{example && <><span className="muted">Example: {example.window}</span><b>{rupees(example.total)}</b></>}
        {canEdit ? <button type="button" className="btn primary" onClick={save}>Save price rules</button> : <span className="fine">Only the owner can change prices.</span>}
        {msg && <span className="saved">{msg}</span>}</section>
    </div>
  );
}

function Shop() {
  const [s, setS] = useState<{ hideOutOfStock: boolean; blockOutOfStockQuotes: boolean } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { api<typeof s>('/admin/settings/shop').then(setS).catch((e) => setMsg(errText(e))); }, []);
  if (!s) return <p className="muted">{msg ?? 'Loading…'}</p>;
  async function save(next: typeof s) { setS(next); try { await api('/admin/settings/shop', { method: 'PUT', body: JSON.stringify(next) }); setMsg('Saved'); } catch (e) { setMsg(errText(e)); } }
  return (
    <section className="side-card narrow">
      <b>Fabrics with no stock</b>
      <label className="toggle-row"><input type="checkbox" checked={s!.hideOutOfStock} onChange={(e) => save({ ...s!, hideOutOfStock: e.target.checked })} />Hide them from the website</label>
      <span className="fine">Off: they stay visible with an “Out of stock · ask us” label.</span>
      <label className="toggle-row"><input type="checkbox" checked={s!.blockOutOfStockQuotes} onChange={(e) => save({ ...s!, blockOutOfStockQuotes: e.target.checked })} />Customers can’t save a quote with them</label>
      <span className="fine">The shop can still quote any fabric from admin.</span>
      {msg && <span className="saved">{msg}</span>}
    </section>
  );
}

interface TUser { _id: string; name: string; phone: string; role: string; isActive: boolean; lastLoginAt: string | null }
function Team({ meId }: { meId?: string }) {
  const [list, setList] = useState<TUser[] | null>(null);
  const [f, setF] = useState({ name: '', phone: '', role: 'staff', password: '' });
  const [err, setErr] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const load = () => api<{ items: TUser[] }>('/admin/users').then((r) => setList(r.items)).catch((e) => setMsg(errText(e)));
  useEffect(() => { void load(); }, []);
  async function add(e: FormEvent) {
    e.preventDefault(); setErr({});
    try { await post('/admin/users', f); setF({ name: '', phone: '', role: 'staff', password: '' }); setMsg('Added. Share the password with them; they can change it in My account.'); void load(); }
    catch (e2) { setErr(fieldErrors(e2)); setMsg(errText(e2)); }
  }
  async function patch(u: TUser, body: Record<string, unknown>, done: string) {
    try { await api(`/admin/users/${u._id}`, { method: 'PATCH', body: JSON.stringify(body) }); setMsg(done); void load(); } catch (e) { setMsg(errText(e)); }
  }
  return (
    <div className="set-grid">
      <section className="side-card wide-card">
        <b>Team</b>
        <table className="ftable"><thead><tr><th>Name</th><th>Phone</th><th>Role</th><th>Last login</th><th /></tr></thead><tbody>
          {list?.map((u) => (
            <tr key={u._id} className={u.isActive ? '' : 'off'}>
              <td><b>{u.name}</b>{u._id === meId && <span className="muted"> (you)</span>}</td><td>{u.phone}</td>
              <td><select value={u.role} disabled={u._id === meId} onChange={(e) => patch(u, { role: e.target.value }, 'Role changed')}><option value="owner">Owner</option><option value="staff">Staff</option><option value="fitter">Fitter</option></select></td>
              <td className="muted">{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'Never'}</td>
              <td>{u._id !== meId && <div className="row gap-10">
                <button type="button" className="btn line small" onClick={() => { const p = window.prompt(`New password for ${u.name} (8+ characters)`); if (p) void patch(u, { password: p }, 'Password reset. They are signed out everywhere.'); }}>Reset password</button>
                <button type="button" className={`btn small ${u.isActive ? 'line danger' : 'grey'}`} onClick={() => patch(u, { isActive: !u.isActive }, u.isActive ? 'Switched off' : 'Switched on')}>{u.isActive ? 'Switch off' : 'Switch on'}</button>
              </div>}</td>
            </tr>
          ))}
        </tbody></table>
        <p className="fine">Staff use leads, quotes, visits, orders and fabrics. Fitters only see their own visits: they can mark them done and add notes. Only owners change prices, website rules and the team.</p>
      </section>
      <form className="side-card" onSubmit={add} noValidate>
        <b>Add someone</b>
        <label className="field">Name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-invalid={!!err.name} /></label>
        <label className="field">Mobile<input value={f.phone} inputMode="tel" onChange={(e) => setF({ ...f, phone: e.target.value })} aria-invalid={!!err.phone} />{err.phone && <small className="err">{err.phone}</small>}</label>
        <label className="field">Role<select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="staff">Staff</option><option value="fitter">Fitter</option><option value="owner">Owner</option></select></label>
        <label className="field">First password<input value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} aria-invalid={!!err.password} />{err.password && <small className="err">{err.password}</small>}</label>
        <button className="btn primary" type="submit">Add to team</button>
      </form>
      {msg && <p className="saved">{msg}</p>}
    </div>
  );
}

function Me() {
  const { user } = useAuth();
  const [f, setF] = useState({ current: '', next: '', again: '' });
  const [msg, setMsg] = useState<string | null>(null);
  async function save(e: FormEvent) {
    e.preventDefault();
    if (f.next !== f.again) { setMsg('The two new passwords are different'); return; }
    try { const r = await post<{ accessToken: string }>('/auth/change-password', { current: f.current, next: f.next }); setAccessToken(r.accessToken); setF({ current: '', next: '', again: '' }); setMsg('Password changed. Other devices are signed out.'); }
    catch (e2) { setMsg(errText(e2)); }
  }
  return (
    <form className="side-card narrow" onSubmit={save}>
      <b>{user?.name}</b><span className="muted">{user?.phone} · {user?.role}</span>
      <label className="field">Current password<input type="password" autoComplete="current-password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} /></label>
      <label className="field">New password<input type="password" autoComplete="new-password" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} /></label>
      <label className="field">New password again<input type="password" autoComplete="new-password" value={f.again} onChange={(e) => setF({ ...f, again: e.target.value })} /></label>
      <button className="btn primary" type="submit" disabled={f.next.length < 8}>Change password</button>
      {msg && <span className="saved">{msg}</span>}
    </form>
  );
}
