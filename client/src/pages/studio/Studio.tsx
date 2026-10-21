import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useCatalog, type Fabric } from '../../lib/catalog';
import { useEstimate } from '../../hooks/useEstimate';
import { fabricPhoto, photo, swatch } from '../../lib/photos';
import { rupees } from '../../lib/format';
import { Seg } from '../../components/Seg';
import { Chevron } from '../../components/Icons';
import { HeadingIcon } from './HeadingIcon';
import { AskStylist } from './AskStylist';
import { QuoteForm } from './QuoteForm';
import {
  HARDWARE, LININGS, PRODUCTS, QUALITIES, ROOMS, STYLES, fabricsFor, fixFabrics, newWindow, sizeError, toEstimate,
  type Product, type Quality, type StudioWindow,
} from './model';
import '../../styles/home.css';
import '../../styles/studio.css';

const STORE = 'parda.studio.v1';
const load = (): StudioWindow[] | null => { try { const v = JSON.parse(localStorage.getItem(STORE) ?? 'null'); return Array.isArray(v) && v.length ? v : null; } catch { return null; } };
const save = (w: StudioWindow[] | null) => { try { if (w) localStorage.setItem(STORE, JSON.stringify(w)); else localStorage.removeItem(STORE); } catch { /* private mode */ } };
const CM_PER_IN = 2.54;

export function Studio() {
  const cat = useCatalog();
  const [params] = useSearchParams();
  const [windows, setWindows] = useState<StudioWindow[]>(() => {
    const w = Number(params.get('w')), h = Number(params.get('h'));
    const product = params.get('product') as Product | null;
    const quality = params.get('quality') as Quality | null;
    if (w || h || product || params.get('fabric')) {
      return [newWindow('Living room', {
        ...(w ? { widthCm: w } : {}), ...(h ? { heightCm: h } : {}),
        ...(product && PRODUCTS.some((p) => p.value === product) ? { product } : {}),
        ...(quality && QUALITIES.some(([q]) => q === quality) ? { quality } : {}),
      })];
    }
    return load() ?? [newWindow()];
  });
  const [active, setActive] = useState(0);
  const [units, setUnits] = useState<'cm' | 'in'>('cm');
  const [showForm, setShowForm] = useState(false);
  const win = windows[Math.min(active, windows.length - 1)];

  useEffect(() => { document.title = 'Design & Quote · Parda Studio'; }, []);
  useEffect(() => save(windows), [windows]);

  // Once fabrics load: apply ?fabric=slug and fill any missing fabric choices.
  useEffect(() => {
    if (!cat.ready) return;
    const slug = params.get('fabric');
    const all = [...cat.curtain, ...cat.sheer, ...cat.blind];
    const wanted = slug ? all.find((f) => f.slug === slug) : undefined;
    setWindows((ws) => ws.map((w, i) => {
      let next = w;
      if (wanted && i === 0) {
        const product: Product = wanted.category === 'blind' ? 'blinds' : wanted.category === 'sheer' ? 'sheer' : w.product === 'sheer' || w.product === 'blinds' ? 'curtain' : w.product;
        next = { ...w, product, fabricId: wanted._id, quality: wanted.quality };
      }
      return fixFabrics(next, cat);
    }));
  }, [cat, params]);

  const update = (patch: Partial<StudioWindow>) =>
    setWindows((ws) => ws.map((w, i) => (i === active ? fixFabrics({ ...w, ...patch }, cat) : w)));
  const addWindow = () => {
    const used = new Set(windows.map((w) => w.room));
    const room = ROOMS.find((r) => !used.has(r)) ?? 'Other';
    setWindows((ws) => [...ws, fixFabrics(newWindow(room, { product: win.product, quality: win.quality, style: win.style }), cat)]);
    setActive(windows.length);
  };
  const removeWindow = (i: number) => {
    setWindows((ws) => ws.filter((_, j) => j !== i));
    setActive((a) => Math.max(0, a >= i ? a - 1 : a));
  };

  const estimateInput = useMemo(() => {
    const list = windows.map(toEstimate);
    return list.every(Boolean) ? (list as NonNullable<(typeof list)[number]>[]) : null;
  }, [windows]);
  const { result, loading, error } = useEstimate(estimateInput, 300);
  const winResult = result?.windows[Math.min(active, windows.length - 1)];

  const all = [...cat.curtain, ...cat.sheer, ...cat.blind];
  const byId = (id?: string | null) => all.find((f) => f._id === id);
  const fabric = byId(win.fabricId);
  const sheer = byId(win.sheerFabricId);
  const choices = fabricsFor(win, cat).filter((f) => f.quality === win.quality || win.product === 'blinds');
  const shown = choices.length ? choices : fabricsFor(win, cat);
  const sErr = sizeError(win);
  const toUnit = (cm: number) => (units === 'cm' ? String(cm) : (cm / CM_PER_IN).toFixed(1).replace(/\.0$/, ''));
  const fromUnit = (v: string) => { const n = Number(v); return units === 'cm' ? Math.round(n) : Math.round(n * CM_PER_IN); };
  const price = (f: Fabric) => (f.pricePerSqFt ? `${rupees(f.pricePerSqFt)}/sq ft` : `${rupees(f.pricePerMetre)}/m`);

  return (
    <>
      <div className="subbar">
        <div className="subbar-inner">
          <b>Design &amp; Quote</b>
          <div className="win-tabs" role="tablist" aria-label="Windows">
            {windows.map((w, i) => (
              <button key={w.id} role="tab" aria-selected={i === active} className="win-tab" onClick={() => setActive(i)}>
                Window {i + 1} · {w.room.replace(' room', '')}
              </button>
            ))}
            {windows.length < 12 && <button type="button" className="link-btn add-win" onClick={addWindow}>+ Add window</button>}
          </div>
        </div>
      </div>

      <div className="studio wrap">
        <div className="studio-top">
          <div><h1>Design your curtains.</h1><p className="lead">Real fabrics, your sizes. The price updates as you choose.</p></div>
          <Link to="/visit" className="more">We can measure for free<Chevron /></Link>
        </div>

        <div className="studio-grid-main">
          <div className="studio-left">
            <div className="preview">
              <img key={fabric?._id ?? 'none'} src={fabric ? fabricPhoto(fabric) : photo(PRODUCTS.find((p) => p.value === win.product)!.photo)} alt={fabric ? `${fabric.name} shown in a room` : 'Curtain preview'} />
              <span className="glass preview-chip">Window {active + 1} · {win.room}</span>
              <div className="glass preview-label">
                {fabric?.colours[0] && <img src={swatch(fabric.colours[0].name)} alt="" onError={(e) => { (e.target as HTMLImageElement).style.visibility = 'hidden'; }} />}
                <span><b>{fabric?.name ?? 'Pick a fabric'}{win.product === 'curtain_sheer' && sheer ? ` + ${sheer.name}` : ''}</b>
                  <span>{[STYLES.find(([v]) => v === win.style)?.[1], win.lining !== 'none' && `${LININGS.find(([v]) => v === win.lining)?.[1]} lining`, HARDWARE.find(([v]) => v === win.hardware)?.[1]].filter(Boolean).join(' · ')}</span></span>
              </div>
            </div>
            <div className="room-chips" role="group" aria-label="Which room is this window in?">
              {ROOMS.map((r) => <button key={r} type="button" aria-pressed={win.room === r} onClick={() => update({ room: r })}>{r}</button>)}
            </div>
            <AskStylist key={win.id} room={win.room} fabric={fabric} onPick={(id) => {
              const f = byId(id);
              if (!f) return;
              update({ fabricId: id, quality: f.quality, product: f.category === 'blind' ? 'blinds' : f.category === 'sheer' ? 'sheer' : win.product === 'sheer' || win.product === 'blinds' ? 'curtain' : win.product });
            }} />
            <div className="included">
              <div className="card-line"><b>Included in the price</b><span className="muted">✓ Stitching and hemming<br />✓ Lining you picked<br />✓ Track or rod and fitting<br />✓ Free measurement visit</span></div>
              <div className="card-dark"><b>Not sure about size?</b><span>Skip the tape. Our team measures every window at home before stitching.</span><Link to="/visit" className="link-dark">Book a free visit <Chevron /></Link></div>
            </div>
          </div>

          <div className="studio-right">
            <section className="opt" aria-labelledby="o-product">
              <h2 id="o-product">Product. <span>What are you making?</span></h2>
              <div className="opt-grid-2">
                {PRODUCTS.map((p) => (
                  <button key={p.value} type="button" className="opt-card" aria-pressed={win.product === p.value} onClick={() => update({ product: p.value })}>
                    <img src={photo(p.photo)} alt="" loading="lazy" /><span><b>{p.title}</b><span>{p.sub}</span></span>
                  </button>
                ))}
              </div>
            </section>

            <section className="opt" aria-labelledby="o-fabric">
              <h2 id="o-fabric">Fabric. <span>{win.product === 'blinds' ? 'Pick a blind.' : 'Pick a quality.'}</span></h2>
              {win.product !== 'blinds' && <Seg label="Quality" options={QUALITIES} value={win.quality} onChange={(quality) => update({ quality, fabricId: null })} />}
              {!cat.ready ? <p className="muted">Loading fabrics…</p> : cat.error ? <p className="err">Fabrics could not load. Is the server running?</p> : (
                <div className="opt-grid-3">
                  {shown.map((f) => (
                    <button key={f._id} type="button" className="opt-card fab" aria-pressed={win.fabricId === f._id} disabled={f.inStock === false} onClick={() => update({ fabricId: f._id })}>
                      <img src={fabricPhoto(f)} alt="" loading="lazy" /><span><b>{f.name}</b><span>{f.inStock === false ? 'Out of stock' : price(f)}</span></span>
                    </button>
                  ))}
                </div>
              )}
              {win.product === 'curtain_sheer' && cat.sheer.length > 0 && (<>
                <h3>Sheer layer</h3>
                <div className="sheer-row">
                  {cat.sheer.map((f) => (
                    <button key={f._id} type="button" className="sheer-pill" aria-pressed={win.sheerFabricId === f._id} disabled={f.inStock === false} onClick={() => update({ sheerFabricId: f._id })}>
                      <img src={fabricPhoto(f)} alt="" />{f.name}<span>{f.inStock === false ? 'Out of stock' : price(f)}</span>
                    </button>
                  ))}
                </div>
              </>)}
              <Link to="/curtains" className="more small">See all fabrics<Chevron /></Link>
            </section>

            {win.product !== 'blinds' && (
              <section className="opt" aria-labelledby="o-style">
                <h2 id="o-style">Style. <span>How should it hang?</span></h2>
                <div className="opt-grid-3 styles">
                  {STYLES.map(([v, l]) => (
                    <button key={v} type="button" className="opt-card style" aria-pressed={win.style === v} onClick={() => update({ style: v })}>
                      <HeadingIcon style={v} /><b>{l}</b>
                    </button>
                  ))}
                </div>
                {win.product !== 'sheer' && (<><h3>Lining</h3><Seg label="Lining" options={LININGS} value={win.lining} onChange={(lining) => update({ lining })} /></>)}
                <h3>Rod or track</h3>
                <Seg label="Rod or track" options={HARDWARE} value={win.hardware} onChange={(hardware) => update({ hardware })} />
              </section>
            )}

            <section className="opt" aria-labelledby="o-size">
              <div className="opt-head"><h2 id="o-size">Size. <span>Your window.</span></h2>
                <Seg size="sm" label="Units" options={[['cm', 'cm'], ['in', 'inches']] as const} value={units} onChange={setUnits} /></div>
              <div className="size-grid">
                {(['widthCm', 'heightCm'] as const).map((k) => (
                  <label key={k} className="size-box">
                    <span>{k === 'widthCm' ? 'Width' : 'Height'}</span>
                    <span><input inputMode="decimal" value={toUnit(win[k])} onChange={(e) => update({ [k]: fromUnit(e.target.value.replace(/[^\d.]/g, '')) || 0 })} aria-invalid={!!sErr} /><span>{units}</span></span>
                  </label>
                ))}
              </div>
              {sErr && <p className="err">{sErr}</p>}
              <Seg label="Where it hangs" options={[['inside', 'Inside the frame'], ['outside', 'Outside the frame']] as const} value={win.mount} onChange={(mount) => update({ mount })} />
              <p className="fine">Measure the glass width and add 15 to 20 cm each side for outside the frame. Not sure? We measure for free.</p>
            </section>

            <section className="summary" aria-labelledby="o-sum" aria-live="polite">
              <div className="opt-head"><h2 id="o-sum">Window {active + 1}. <span>So far.</span></h2>
                {windows.length > 1 && <button type="button" className="link-btn danger" onClick={() => removeWindow(active)}>Remove window</button>}</div>
              {winResult ? (
                <table><tbody>
                  {winResult.lines.map((l) => (
                    <tr key={l.item}><td>{l.item} <span className="muted">· {l.qty} {l.unit}{l.qty === 1 || l.unit === 'ft' || l.unit === 'm' ? '' : 's'}</span></td><td>{rupees(l.amount)}</td></tr>
                  ))}
                  <tr className="sum-total"><td>Window {active + 1} total</td><td>{rupees(winResult.total)}</td></tr>
                </tbody></table>
              ) : <p className="muted">{error ?? (sErr ? 'Fix the size to see the price.' : 'Working out the price…')}</p>}
              <p className="fine">Estimate from the shop’s price list. The final price is confirmed after the free visit.</p>
            </section>
          </div>
        </div>
      </div>

      <div className="price-bar">
        <div className="glass price-bar-inner">
          {fabric && <img src={fabricPhoto(fabric)} alt="" />}
          <span className="pb-text"><b>{windows.length} window{windows.length > 1 ? 's' : ''}</b><span>{windows.map((w) => `${w.room.replace(' room', '')}: ${byId(w.fabricId)?.name ?? '—'}${w.product === 'curtain_sheer' ? ' + sheer' : ''}`).slice(0, 3).join(' · ')}</span></span>
          <span className="pb-price"><b className={loading ? 'is-loading' : ''}>{result ? rupees(result.total) : '₹ …'}</b><span>Stitched and fitted</span></span>
          <button type="button" className="pill pill-lg" disabled={!result || loading} onClick={() => setShowForm(true)}>Get my quote</button>
        </div>
      </div>

      {showForm && estimateInput && <QuoteForm windows={estimateInput} total={result?.total ?? null} onClose={() => setShowForm(false)} onDone={() => save(null)} />}
    </>
  );
}
