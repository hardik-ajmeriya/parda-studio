import { useCallback, useEffect, useRef, useState } from 'react';
import { api, post } from '../../../lib/api';
import { fabricPhoto } from '../../../lib/photos';
import { rupees } from '../../../lib/format';
import { Spark } from '../../../components/Icons';
import { AdminTop, Sheet, errText, fieldErrors } from '../shared';
import '../../../styles/studio.css';

interface F { _id: string; slug: string; name: string; category: string; quality: string; type: string; lightControl: string; pricePerMetre?: number; pricePerSqFt?: number;
  stockMetres: number; lowStockAt: number; isActive: boolean; widthCm?: number; composition?: string; care?: string; colours: { name: string; hex?: string }[];
  images?: { url: string; kind?: string }[]; description?: { en?: string; gu?: string; hi?: string } }
const CATS = [['', 'All'], ['curtain', 'Curtain'], ['sheer', 'Sheer'], ['lining', 'Lining'], ['blind', 'Blinds']] as const;
const stockTone = (f: F) => (!f.isActive ? ['Hidden', 'grey'] : f.category === 'blind' ? ['On sale', 'green'] : f.stockMetres <= 0 ? ['Out', 'red'] : f.stockMetres <= f.lowStockAt ? ['Low', 'orange'] : ['In stock', 'green']);

export function Fabrics() {
  const [data, setData] = useState<{ items: F[]; stock: { low: number; out: number } } | null>(null);
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const load = useCallback(() => api<{ items: F[]; stock: { low: number; out: number } }>(`/admin/fabrics?${new URLSearchParams({ category: cat, q })}`).then(setData).catch(() => {}), [cat, q]);
  useEffect(() => { const t = setTimeout(load, q ? 250 : 0); return () => clearTimeout(t); }, [load, q]);
  const fabric = data?.items.find((f) => f._id === sel) ?? null;

  return (
    <div className="fabrics-adm">
      <AdminTop title="Fabrics and prices" sub="What customers see on the website">
        <div className="row gap-10"><button type="button" className="btn grey" onClick={() => setImporting(true)}>Import price list</button><button type="button" className="btn primary" onClick={() => setAdding(true)}>+ Add fabric</button></div>
      </AdminTop>
      <div className="fab-body">
        <div className="fab-list">
          <div className="lead-tools">
            <div className="seg seg-sm" role="radiogroup" aria-label="Category">{CATS.map(([v, l]) => <button key={v || 'all'} type="button" role="radio" aria-checked={cat === v} onClick={() => setCat(v)}>{l}</button>)}</div>
            <input type="search" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search fabrics" />
            {!!data?.stock.low && <span className="st orange">{data.stock.low} running low</span>}
            {!!data?.stock.out && <span className="st red">{data.stock.out} out of stock</span>}
          </div>
          <table className="ftable">
            <thead><tr><th scope="col">Fabric</th><th scope="col">Quality</th><th scope="col">Type</th><th scope="col" className="r">Price</th><th scope="col" className="r">Stock</th><th scope="col">Status</th></tr></thead>
            <tbody>
              {data?.items.map((f) => {
                const [label, tone] = stockTone(f);
                return (
                  <tr key={f._id} className={sel === f._id ? 'on' : ''} onClick={() => setSel(f._id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setSel(f._id)}>
                    <td><span className="fcell"><img src={fabricPhoto(f)} alt="" /><b>{f.name}</b></span></td>
                    <td className="cap">{f.quality}</td><td className="cap">{f.category === 'curtain' ? f.type.replace('_', ' ') : f.category}</td>
                    <td className="r">{f.pricePerSqFt ? `${rupees(f.pricePerSqFt)}/sq ft` : `${rupees(f.pricePerMetre)}/m`}</td>
                    <td className="r">{f.category === 'blind' ? '–' : `${f.stockMetres} m`}</td>
                    <td><span className={`st ${tone}`}>{label}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {data && !data.items.length && <p className="muted pad">No fabrics.</p>}
        </div>
        {fabric ? <FabricPanel key={fabric._id} f={fabric} onSaved={load} /> : <aside className="fab-panel empty"><p className="muted">Pick a fabric to change its price, stock, photos and description.</p></aside>}
      </div>
      {adding && <AddFabric onClose={() => setAdding(false)} onDone={(id) => { setAdding(false); void load().then(() => setSel(id)); }} />}
      {importing && <ImportCsv onClose={() => setImporting(false)} onDone={load} />}
    </div>
  );
}

function FabricPanel({ f, onSaved }: { f: F; onSaved: () => void }) {
  const [form, setForm] = useState({ price: f.pricePerSqFt ?? f.pricePerMetre ?? 0, stockMetres: f.stockMetres, lowStockAt: f.lowStockAt, isActive: f.isActive, composition: f.composition ?? '', care: f.care ?? '' });
  const [desc, setDesc] = useState({ en: f.description?.en ?? '', gu: f.description?.gu ?? '', hi: f.description?.hi ?? '' });
  const [lang, setLang] = useState<'en' | 'gu' | 'hi'>('en');
  const [tone, setTone] = useState('warm');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const flash = (t: string) => { setMsg(t); setTimeout(() => setMsg(null), 2200); };

  async function save(body: Record<string, unknown>, what = 'Saved') {
    setBusy('save');
    try { await api(`/admin/fabrics/${f._id}`, { method: 'PATCH', body: JSON.stringify(body) }); onSaved(); flash(what); } catch (e) { setMsg(errText(e)); } finally { setBusy(null); }
  }
  async function upload(files: FileList | null) {
    if (!files?.length) return;
    const fd = new FormData(); for (const x of Array.from(files)) fd.append('images', x); fd.append('kind', 'room');
    setBusy('upload');
    try { await api(`/admin/fabrics/${f._id}/images`, { method: 'POST', body: fd }); onSaved(); flash('Photo added'); } catch (e) { setMsg(errText(e)); } finally { setBusy(null); if (file.current) file.current.value = ''; }
  }
  async function write() {
    setBusy('ai');
    try { const r = await post<{ description: typeof desc; ai: boolean }>(`/admin/fabrics/${f._id}/ai-description`, { languages: ['en', 'gu', 'hi'], tone, maxWords: 45 }); setDesc({ ...desc, ...r.description }); flash(r.ai ? 'Draft written by AI. Check it, then save.' : 'Template text. Edit it, then save.'); }
    catch (e) { setMsg(errText(e)); } finally { setBusy(null); }
  }
  const isBlind = f.category === 'blind';
  return (
    <aside className="fab-panel">
      <div className="fp-head"><b>{f.name}</b><a className="btn line small" href={`/fabrics/${f.slug}`} target="_blank" rel="noreferrer">View on site</a></div>
      <div className="fp-photos">
        <img src={fabricPhoto(f)} alt="" />
        {(f.images ?? []).filter((i) => i.url.startsWith('/uploads/')).slice(0, 3).map((i) => <img key={i.url} src={i.url} alt="" />)}
        <button type="button" className="add-photo" onClick={() => file.current?.click()} disabled={busy === 'upload'}>{busy === 'upload' ? 'Uploading…' : '+ Add photo'}</button>
        <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => upload(e.target.files)} />
      </div>
      <div className="fp-fields">
        <label>{isBlind ? 'Price / sq ft' : 'Price / m'}<input inputMode="numeric" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value.replace(/\D/g, '')) })} /></label>
        {!isBlind && <label>Stock (m)<input inputMode="decimal" value={form.stockMetres} onChange={(e) => setForm({ ...form, stockMetres: Number(e.target.value.replace(/[^\d.]/g, '')) })} /></label>}
        {!isBlind && <label>Warn below (m)<input inputMode="numeric" value={form.lowStockAt} onChange={(e) => setForm({ ...form, lowStockAt: Number(e.target.value.replace(/\D/g, '')) })} /></label>}
        <label>Made of<input value={form.composition} onChange={(e) => setForm({ ...form, composition: e.target.value })} /></label>
        <label>Care<input value={form.care} onChange={(e) => setForm({ ...form, care: e.target.value })} /></label>
        <label className="toggle"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />Show on website</label>
      </div>
      <button type="button" className="btn primary" disabled={busy === 'save'} onClick={() => save({ [isBlind ? 'pricePerSqFt' : 'pricePerMetre']: form.price, ...(isBlind ? {} : { stockMetres: form.stockMetres, lowStockAt: form.lowStockAt }), isActive: form.isActive, composition: form.composition || undefined, care: form.care || undefined })}>Save changes</button>
      <section className="ai-card">
        <div className="ai-head"><Spark size={16} /><b>Description</b>
          <span className="reply-opts"><div className="seg seg-sm" role="radiogroup" aria-label="Tone">{['warm', 'short', 'premium'].map((t) => <button key={t} type="button" role="radio" aria-checked={tone === t} onClick={() => setTone(t)}>{t}</button>)}</div></span></div>
        <div className="seg seg-sm" role="radiogroup" aria-label="Language">{(['en', 'gu', 'hi'] as const).map((l) => <button key={l} type="button" role="radio" aria-checked={lang === l} onClick={() => setLang(l)}>{{ en: 'English', gu: 'ગુજરાતી', hi: 'हिन्दी' }[l]}</button>)}</div>
        <textarea className={`reply-text ${lang}`} lang={lang} rows={4} value={desc[lang]} onChange={(e) => setDesc({ ...desc, [lang]: e.target.value })} placeholder="Write it, or let the AI draft it from the photo." />
        <div className="row gap-10"><button type="button" className="btn grey" onClick={write} disabled={busy === 'ai'}>{busy === 'ai' ? 'Writing…' : 'Write with AI'}</button><button type="button" className="btn primary" onClick={() => save({ description: desc }, 'Description saved')}>Save description</button></div>
      </section>
      {msg && <p className="saved" role="status">{msg}</p>}
    </aside>
  );
}

function AddFabric({ onClose, onDone }: { onClose: () => void; onDone: (id: string) => void }) {
  const [f, setF] = useState({ name: '', category: 'curtain', quality: 'standard', type: 'plain', lightControl: 'filtering', price: 0, widthCm: 140, stockMetres: 0, colour: '' });
  const [err, setErr] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  async function submit() {
    try {
      const blind = f.category === 'blind';
      const r = await post<{ _id: string }>('/admin/fabrics', { name: f.name, category: f.category, quality: f.quality, type: f.category === 'sheer' ? 'sheer' : f.type, lightControl: f.category === 'sheer' ? 'sheer' : f.lightControl,
        ...(blind ? { pricePerSqFt: f.price } : { pricePerMetre: f.price }), widthCm: f.widthCm, stockMetres: f.stockMetres, colours: f.colour ? [{ name: f.colour }] : [] });
      onDone(r._id);
    } catch (e) { setErr(fieldErrors(e)); setMsg(errText(e)); }
  }
  return (
    <Sheet title="Add fabric" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
        <label className="field">Name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-invalid={!!err.name} />{err.name && <small className="err">{err.name}</small>}</label>
        <div className="field-row">
          <label className="field">Category<select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}><option value="curtain">Curtain</option><option value="sheer">Sheer</option><option value="lining">Lining</option><option value="blind">Blind</option></select></label>
          <label className="field">Quality<select value={f.quality} onChange={(e) => setF({ ...f, quality: e.target.value })}><option value="economy">Economy</option><option value="standard">Standard</option><option value="premium">Premium</option></select></label>
        </div>
        {f.category === 'curtain' && <div className="field-row">
          <label className="field">Look<select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="plain">Plain</option><option value="linen_look">Linen look</option><option value="pattern">Pattern</option><option value="dimout">Dim-out</option><option value="blackout">Blackout</option></select></label>
          <label className="field">Light<select value={f.lightControl} onChange={(e) => setF({ ...f, lightControl: e.target.value })}><option value="filtering">Light filtering</option><option value="dimout">Dim-out</option><option value="blackout">Blackout</option></select></label>
        </div>}
        <div className="field-row">
          <label className="field">{f.category === 'blind' ? 'Price / sq ft (₹)' : 'Price / m (₹)'}<input inputMode="numeric" value={f.price} onChange={(e) => setF({ ...f, price: Number(e.target.value.replace(/\D/g, '')) })} aria-invalid={!!err.pricePerMetre} />{err.pricePerMetre && <small className="err">{err.pricePerMetre}</small>}</label>
          <label className="field">Roll width (cm)<input inputMode="numeric" value={f.widthCm} onChange={(e) => setF({ ...f, widthCm: Number(e.target.value.replace(/\D/g, '')) })} /></label>
        </div>
        <div className="field-row">
          <label className="field">Stock (m)<input inputMode="numeric" value={f.stockMetres} onChange={(e) => setF({ ...f, stockMetres: Number(e.target.value.replace(/\D/g, '')) })} /></label>
          <label className="field">Colour name<input value={f.colour} onChange={(e) => setF({ ...f, colour: e.target.value })} placeholder="e.g. Honey" /></label>
        </div>
        {msg && <p className="err">{msg}</p>}
        <button className="pill pill-lg wide" type="submit">Add fabric</button>
      </form>
    </Sheet>
  );
}

function ImportCsv({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [res, setRes] = useState<{ rows: number; updated: number; notFound: string[]; errors: { row: number; message: string }[] } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  async function go(file?: File) {
    if (!file) return;
    const fd = new FormData(); fd.append('file', file); fd.append('mode', 'update_prices');
    try { setRes(await api(`/admin/fabrics/import`, { method: 'POST', body: fd })); onDone(); } catch (e) { setMsg(errText(e)); }
  }
  return (
    <Sheet title="Import price list" onClose={onClose}>
      <p className="muted">A .csv file with columns <b className="ink">name</b>, <b className="ink">pricePerMetre</b> and/or <b className="ink">stockMetres</b>. Rows are matched by fabric name.</p>
      <label className="drop"><input type="file" accept=".csv,text/csv" onChange={(e) => go(e.target.files?.[0])} />Choose CSV file</label>
      {res && <div className="side-card"><b>{res.updated} of {res.rows} rows updated</b>
        {res.notFound.length > 0 && <span className="muted">Not found: {res.notFound.join(', ')}</span>}
        {res.errors.map((e) => <span key={e.row} className="err">Row {e.row}: {e.message}</span>)}</div>}
      {msg && <p className="err">{msg}</p>}
    </Sheet>
  );
}
