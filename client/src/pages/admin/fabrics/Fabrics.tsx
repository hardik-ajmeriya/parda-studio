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
        {fabric ? <FabricPanel key={fabric._id} f={fabric} onSaved={load} onClose={() => setSel(null)} /> : <aside className="fab-panel empty"><p className="muted">Pick a fabric to change its price, stock, photos and description.</p></aside>}
      </div>
      {adding && <AddFabric onClose={() => setAdding(false)} onDone={(id) => { setAdding(false); void load().then(() => setSel(id)); }} />}
      {importing && <ImportCsv onClose={() => setImporting(false)} onDone={load} />}
    </div>
  );
}

type Tab = 'details' | 'stock' | 'photos' | 'text';
interface Move { _id: string; change: number; balanceAfter: number; reason: string; note?: string; createdAt: string; by?: { name: string }; orderId?: { number: string } }
const REASON: Record<string, string> = { order: 'Used for order', order_cancelled: 'Order cancelled', restock: 'Received', adjust: 'Stock count', import: 'Price list import', opening: 'Opening stock' };

function FabricPanel({ f, onSaved, onClose }: { f: F; onSaved: () => void; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('details');
  const [msg, setMsg] = useState<string | null>(null);
  const flash = (t: string) => { setMsg(t); setTimeout(() => setMsg(null), 2400); };
  const [label, tone] = stockTone(f);
  return (
    <aside className="fab-panel">
      <div className="fp-head"><b>{f.name}</b><span className={`st ${tone}`}>{label}</span><a className="btn line small" href={`/fabrics/${f.slug}`} target="_blank" rel="noreferrer">View on site</a><button type="button" className="fp-close" aria-label="Close" onClick={onClose}>×</button></div>
      <div className="seg seg-sm" role="tablist" aria-label="Fabric sections">
        {([['details', 'Details'], ['stock', 'Stock'], ['photos', 'Photos'], ['text', 'Description']] as [Tab, string][]).map(([v, l]) => (
          <button key={v} type="button" role="tab" aria-selected={tab === v} aria-checked={tab === v} onClick={() => setTab(v)}>{l}</button>
        ))}
      </div>
      {tab === 'details' && <DetailsTab f={f} onSaved={onSaved} flash={flash} />}
      {tab === 'stock' && <StockTab f={f} onSaved={onSaved} flash={flash} />}
      {tab === 'photos' && <PhotosTab f={f} onSaved={onSaved} flash={flash} />}
      {tab === 'text' && <TextTab f={f} onSaved={onSaved} flash={flash} />}
      {msg && <p className="saved" role="status">{msg}</p>}
    </aside>
  );
}

type TabProps = { f: F; onSaved: () => void; flash: (t: string) => void };

function DetailsTab({ f, onSaved, flash }: TabProps) {
  const isBlind = f.category === 'blind';
  const [d, setD] = useState({ name: f.name, quality: f.quality, type: f.type, lightControl: f.lightControl, widthCm: f.widthCm ?? 140,
    price: f.pricePerSqFt ?? f.pricePerMetre ?? 0, lowStockAt: f.lowStockAt, composition: f.composition ?? '', care: f.care ?? '', isActive: f.isActive,
    colours: f.colours.map((c) => ({ name: c.name, hex: c.hex ?? '#cccccc' })) });
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const setColour = (i: number, patch: Partial<{ name: string; hex: string }>) => setD({ ...d, colours: d.colours.map((c, j) => (j === i ? { ...c, ...patch } : c)) });
  async function save() {
    setBusy(true); setErr({});
    try {
      await api(`/admin/fabrics/${f._id}`, { method: 'PATCH', body: JSON.stringify({
        name: d.name, quality: d.quality, ...(f.category === 'curtain' ? { type: d.type, lightControl: d.lightControl } : {}), widthCm: d.widthCm,
        [isBlind ? 'pricePerSqFt' : 'pricePerMetre']: d.price, lowStockAt: d.lowStockAt, composition: d.composition || undefined, care: d.care || undefined,
        isActive: d.isActive, colours: d.colours.filter((c) => c.name.trim()).map((c) => ({ name: c.name.trim(), hex: c.hex })),
      }) });
      onSaved(); flash('Details saved');
    } catch (e) { setErr(fieldErrors(e)); flash(errText(e)); } finally { setBusy(false); }
  }
  return (
    <div className="fp-tab">
      <div className="fp-fields">
        <label className="span2">Name<input value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} aria-invalid={!!err.name} /></label>
        <label>Quality<select value={d.quality} onChange={(e) => setD({ ...d, quality: e.target.value })}><option value="economy">Economy</option><option value="standard">Standard</option><option value="premium">Premium</option></select></label>
        <label>{isBlind ? 'Price / sq ft (₹)' : 'Price / m (₹)'}<input inputMode="numeric" value={d.price} onChange={(e) => setD({ ...d, price: Number(e.target.value.replace(/\D/g, '')) })} /></label>
        {f.category === 'curtain' && <>
          <label>Look<select value={d.type} onChange={(e) => setD({ ...d, type: e.target.value })}><option value="plain">Plain</option><option value="linen_look">Linen look</option><option value="pattern">Pattern</option><option value="dimout">Dim-out</option><option value="blackout">Blackout</option></select></label>
          <label>Light<select value={d.lightControl} onChange={(e) => setD({ ...d, lightControl: e.target.value })}><option value="filtering">Light filtering</option><option value="dimout">Dim-out</option><option value="blackout">Blackout</option></select></label>
        </>}
        {!isBlind && <label>Roll width (cm)<input inputMode="numeric" value={d.widthCm} onChange={(e) => setD({ ...d, widthCm: Number(e.target.value.replace(/\D/g, '')) })} /></label>}
        {!isBlind && <label>Warn below (m)<input inputMode="numeric" value={d.lowStockAt} onChange={(e) => setD({ ...d, lowStockAt: Number(e.target.value.replace(/\D/g, '')) })} /></label>}
        <label>Made of<input value={d.composition} onChange={(e) => setD({ ...d, composition: e.target.value })} /></label>
        <label>Care<input value={d.care} onChange={(e) => setD({ ...d, care: e.target.value })} /></label>
      </div>
      <div className="colours-edit">
        <b>Colours</b>
        {d.colours.map((c, i) => (
          <div key={i} className="colour-row">
            <input type="color" value={c.hex} onChange={(e) => setColour(i, { hex: e.target.value })} aria-label={`Colour ${i + 1}`} />
            <input value={c.name} onChange={(e) => setColour(i, { name: e.target.value })} placeholder="Colour name" aria-label={`Colour ${i + 1} name`} />
            <button type="button" className="x-btn" aria-label={`Remove ${c.name}`} onClick={() => setD({ ...d, colours: d.colours.filter((_, j) => j !== i) })}>×</button>
          </div>
        ))}
        <button type="button" className="link-btn" onClick={() => setD({ ...d, colours: [...d.colours, { name: '', hex: '#cccccc' }] })}>+ Add colour</button>
      </div>
      <label className="toggle-row"><input type="checkbox" checked={d.isActive} onChange={(e) => setD({ ...d, isActive: e.target.checked })} />Show on website</label>
      <button type="button" className="btn primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save details'}</button>
    </div>
  );
}

function StockTab({ f, onSaved, flash }: TabProps) {
  const [moves, setMoves] = useState<Move[] | null>(null);
  const [mode, setMode] = useState<'received' | 'set'>('received');
  const [metres, setMetres] = useState('');
  const [note, setNote] = useState('');
  const [now, setNow] = useState(f.stockMetres);
  const load = useCallback(() => api<{ items: Move[] }>(`/admin/fabrics/${f._id}/stock`).then((r) => setMoves(r.items)).catch(() => setMoves([])), [f._id]);
  useEffect(() => { void load(); }, [load]);
  if (f.category === 'blind') return <p className="muted">Blinds are made to order, so there is no stock to track.</p>;
  async function save() {
    try {
      const r = await post<{ stockMetres: number }>(`/admin/fabrics/${f._id}/stock`, { mode, metres: Number(metres), note: note || undefined });
      setNow(r.stockMetres); setMetres(''); setNote(''); void load(); onSaved(); flash(mode === 'received' ? 'Stock added' : 'Stock count saved');
    } catch (e) { flash(errText(e)); }
  }
  return (
    <div className="fp-tab">
      <div className="stock-now"><span>In stock</span><b className={now <= 0 ? 'neg' : now <= f.lowStockAt ? 'low' : ''}>{now} m</b><span className="muted">Warns below {f.lowStockAt} m</span></div>
      <div className="seg seg-sm" role="radiogroup" aria-label="Kind of change">
        <button type="button" role="radio" aria-checked={mode === 'received'} onClick={() => setMode('received')}>+ Received</button>
        <button type="button" role="radio" aria-checked={mode === 'set'} onClick={() => setMode('set')}>Stock count</button>
      </div>
      <div className="fp-fields">
        <label>{mode === 'received' ? 'Metres received' : 'Metres counted'}<input inputMode="decimal" value={metres} onChange={(e) => setMetres(e.target.value.replace(/[^\d.]/g, ''))} placeholder="0" /></label>
        <label>Note<input value={note} onChange={(e) => setNote(e.target.value)} placeholder={mode === 'received' ? 'Supplier, bill no.' : 'Why it changed'} /></label>
      </div>
      <button type="button" className="btn primary" disabled={!metres} onClick={save}>{mode === 'received' ? `Add ${metres || 0} m` : `Set to ${metres || 0} m`}</button>
      <p className="fine">Orders take fabric out automatically; a cancelled order puts it back.</p>
      <b>History</b>
      <ul className="moves">
        {moves === null && <li className="muted">Loading…</li>}
        {moves?.length === 0 && <li className="muted">No changes yet.</li>}
        {moves?.map((m) => (
          <li key={m._id}>
            <b className={m.change < 0 ? 'neg' : 'pos'}>{m.change > 0 ? '+' : ''}{m.change} m</b>
            <span>{REASON[m.reason] ?? m.reason}{m.orderId ? ` · ${m.orderId.number}` : ''}{m.note && m.reason !== 'order' ? ` · ${m.note}` : ''}</span>
            <span className="muted">{new Date(m.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}{m.by ? ` · ${m.by.name}` : ''} · left {m.balanceAfter} m</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PhotosTab({ f, onSaved, flash }: TabProps) {
  const [images, setImages] = useState(f.images ?? []);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  async function upload(files: FileList | null) {
    if (!files?.length) return;
    const fd = new FormData(); for (const x of Array.from(files)) fd.append('images', x); fd.append('kind', 'room');
    setBusy(true);
    try { const r = await api<{ images: typeof images }>(`/admin/fabrics/${f._id}/images`, { method: 'POST', body: fd }); setImages(r.images); onSaved(); flash('Photo added'); }
    catch (e) { flash(errText(e)); } finally { setBusy(false); if (file.current) file.current.value = ''; }
  }
  async function order(next: typeof images) {
    try { const r = await api<{ images: typeof images }>(`/admin/fabrics/${f._id}/images`, { method: 'PUT', body: JSON.stringify({ urls: next.map((i) => i.url) }) }); setImages(r.images); onSaved(); } catch (e) { flash(errText(e)); }
  }
  async function remove(url: string) {
    if (!window.confirm('Delete this photo?')) return;
    try { const r = await api<{ images: typeof images }>(`/admin/fabrics/${f._id}/images`, { method: 'DELETE', body: JSON.stringify({ url }) }); setImages(r.images); onSaved(); flash('Photo deleted'); } catch (e) { flash(errText(e)); }
  }
  const move = (i: number, d: -1 | 1) => { const n = [...images]; [n[i], n[i + d]] = [n[i + d], n[i]]; void order(n); };
  return (
    <div className="fp-tab">
      <p className="fine">The first photo is the main one on the website. {images.length === 0 && 'No photos yet: the site shows a sample photo.'}</p>
      <div className="photo-grid">
        {images.map((im, i) => (
          <figure key={im.url} className={i === 0 ? 'main' : ''}>
            <img src={im.url.startsWith('/uploads/') ? im.url : fabricPhoto({ ...f, images: [] })} alt="" />
            {i === 0 && <span className="main-tag">Main</span>}
            <figcaption>
              {i > 0 && <button type="button" onClick={() => void order([im, ...images.filter((_, j) => j !== i)])} aria-label="Make main photo">★</button>}
              <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move left">←</button>
              <button type="button" disabled={i === images.length - 1} onClick={() => move(i, 1)} aria-label="Move right">→</button>
              <button type="button" onClick={() => void remove(im.url)} aria-label="Delete photo" className="del">×</button>
            </figcaption>
          </figure>
        ))}
        <button type="button" className="add-photo" onClick={() => file.current?.click()} disabled={busy}>{busy ? 'Uploading…' : '+ Add photos'}</button>
        <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => upload(e.target.files)} />
      </div>
      <p className="fine">JPG, PNG or WebP, up to 5 MB each.</p>
    </div>
  );
}

function TextTab({ f, onSaved, flash }: TabProps) {
  const [desc, setDesc] = useState({ en: f.description?.en ?? '', gu: f.description?.gu ?? '', hi: f.description?.hi ?? '' });
  const [lang, setLang] = useState<'en' | 'gu' | 'hi'>('en');
  const [tone, setTone] = useState('warm');
  const [busy, setBusy] = useState(false);
  async function write() {
    setBusy(true);
    try { const r = await post<{ description: typeof desc; ai: boolean }>(`/admin/fabrics/${f._id}/ai-description`, { languages: ['en', 'gu', 'hi'], tone, maxWords: 45 }); setDesc({ ...desc, ...r.description }); flash(r.ai ? 'Draft written by AI. Check it, then save.' : 'Template text. Edit it, then save.'); }
    catch (e) { flash(errText(e)); } finally { setBusy(false); }
  }
  async function save() {
    try { await api(`/admin/fabrics/${f._id}`, { method: 'PATCH', body: JSON.stringify({ description: desc }) }); onSaved(); flash('Description saved'); } catch (e) { flash(errText(e)); }
  }
  return (
    <div className="fp-tab">
      <section className="ai-card">
        <div className="ai-head"><Spark size={16} /><b>Description</b>
          <span className="reply-opts"><div className="seg seg-sm" role="radiogroup" aria-label="Tone">{['warm', 'short', 'premium'].map((t) => <button key={t} type="button" role="radio" aria-checked={tone === t} onClick={() => setTone(t)}>{t}</button>)}</div></span></div>
        <div className="seg seg-sm" role="radiogroup" aria-label="Language">{(['en', 'gu', 'hi'] as const).map((l) => <button key={l} type="button" role="radio" aria-checked={lang === l} onClick={() => setLang(l)}>{{ en: 'English', gu: 'ગુજરાતી', hi: 'हिन्दी' }[l]}</button>)}</div>
        <textarea className={`reply-text ${lang}`} lang={lang} rows={5} value={desc[lang]} onChange={(e) => setDesc({ ...desc, [lang]: e.target.value })} placeholder="Write it, or let the AI draft it from the photo." />
        <div className="row gap-10"><button type="button" className="btn grey" onClick={write} disabled={busy}>{busy ? 'Writing…' : 'Write with AI'}</button><button type="button" className="btn primary" onClick={save}>Save description</button></div>
      </section>
    </div>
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
