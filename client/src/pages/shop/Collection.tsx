import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useCatalog, fabricPrice, LIGHT_LABEL, TYPE_LABEL, type Fabric } from '../../lib/catalog';
import { fabricPhoto, photo, SWATCHES } from '../../lib/photos';
import { ColourDot } from '../../components/ColourDot';
import { Spark, Chevron } from '../../components/Icons';
import '../../styles/home.css';
import '../../styles/shop.css';

const CATS = [
  { key: '', label: 'All', img: 'fab-stack-colour' },
  { key: 'curtain', label: 'Curtains', img: 'room-gold-living' },
  { key: 'sheer', label: 'Sheers', img: 'sheer-closeup' },
  { key: 'blind', label: 'Blinds', img: 'room-arch-window' },
  { key: 'blackout', label: 'Blackout', img: 'pink-blue' },
  { key: 'linen_look', label: 'Linen look', img: 'fab-stack-neutral' },
] as const;
const QUALITIES = [['economy', 'Economy'], ['standard', 'Standard'], ['premium', 'Premium']] as const;
const LIGHTS = [['sheer', 'Sheer'], ['filtering', 'Light filtering'], ['dimout', 'Dim-out'], ['blackout', 'Blackout']] as const;
const SORTS = [['popular', 'Most popular'], ['price_asc', 'Price: low to high'], ['price_desc', 'Price: high to low'], ['name', 'Name']] as const;
// Links from Home use ?room= and ?type=; turn them into filters.
const ROOM_LIGHT: Record<string, string[]> = { bedroom: ['dimout', 'blackout'], study: ['sheer', 'filtering'], living: ['filtering', 'sheer'] };

const priceOf = (f: Fabric) => f.pricePerMetre ?? f.pricePerSqFt ?? 0;

export function Collection() {
  const cat = useCatalog();
  const [sp, setSp] = useSearchParams();
  const get = (k: string) => sp.getAll(k).flatMap((v) => v.split(',')).filter(Boolean);
  const type = sp.get('type') ?? '';
  const view = type === 'sheer' ? 'sheer' : type === 'blinds' ? 'blind' : sp.get('view') ?? (type ? type : '');
  const qualities = get('quality');
  const lights = sp.get('light') ? get('light') : sp.get('room') ? ROOM_LIGHT[sp.get('room')!] ?? [] : [];
  const colours = get('colour');
  const sort = sp.get('sort') ?? 'popular';
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => { document.title = 'Curtains, sheers and blinds · Parda Studio'; }, []);

  const set = (k: string, values: string[] | string | null) => {
    const next = new URLSearchParams(sp);
    next.delete(k); if (k === 'light') next.delete('room');
    if (Array.isArray(values)) { if (values.length) next.set(k, values.join(',')); } else if (values) next.set(k, values);
    setSp(next, { replace: true });
  };
  const toggle = (k: string, list: string[], v: string) => set(k, list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const setView = (v: string) => { const next = new URLSearchParams(sp); next.delete('type'); if (v) next.set('view', v); else next.delete('view'); setSp(next, { replace: true }); };

  const all = useMemo(() => [...cat.curtain, ...cat.sheer, ...cat.blind], [cat]);
  const list = useMemo(() => {
    let l = all.filter((f) => {
      if (view === 'curtain' || view === 'sheer' || view === 'blind') { if (f.category !== view) return false; }
      else if (view === 'blackout') { if (f.lightControl !== 'blackout' && f.lightControl !== 'dimout') return false; }
      else if (view) { if (f.type !== view) return false; }
      if (qualities.length && !qualities.includes(f.quality)) return false;
      if (lights.length && !lights.includes(f.lightControl)) return false;
      if (colours.length && !f.colours.some((c) => colours.some((x) => x.toLowerCase() === c.name.toLowerCase()))) return false;
      return true;
    });
    if (sort === 'price_asc') l = [...l].sort((a, b) => priceOf(a) - priceOf(b));
    if (sort === 'price_desc') l = [...l].sort((a, b) => priceOf(b) - priceOf(a));
    if (sort === 'name') l = [...l].sort((a, b) => a.name.localeCompare(b.name));
    return l;
  }, [all, view, qualities, lights, colours, sort]);
  const active = qualities.length + lights.length + colours.length;
  // Only offer colours some fabric actually comes in (plus any already picked, so it can be cleared).
  const shopColours = useMemo(() => {
    const have = new Set(all.flatMap((f) => f.colours.map((c) => c.name.toLowerCase())));
    return SWATCHES.filter((c) => have.has(c.toLowerCase()) || colours.includes(c));
  }, [all, colours]);
  const title = CATS.find((c) => c.key === view)?.label ?? 'All fabrics';

  return (
    <>
      <div className="subbar"><div className="subbar-inner"><b>{view ? title : 'Shop'}</b>
        <nav aria-label="Shop links"><a href="#compare">Compare qualities</a></nav></div></div>

      <div className="wrap shop">
        <div className="shop-head">
          <h1>{view === 'sheer' ? 'Sheers.' : view === 'blind' ? 'Blinds.' : view === 'curtain' ? 'Curtains.' : 'Curtains, sheers and blinds.'}</h1>
          <p className="lead">{all.length ? `${all.length} fabrics in ${new Set(all.flatMap((f) => f.colours.map((c) => c.name))).size}+ colours. Every price per metre, shown.` : 'Real fabrics with real prices.'}</p>
        </div>

        <div className="cat-chips" role="group" aria-label="Category">
          {CATS.map((c) => (
            <button key={c.key} type="button" className="cat-chip" aria-pressed={view === c.key} onClick={() => setView(c.key)}>
              <img src={photo(c.img)} alt="" loading="lazy" /><span>{c.label}</span>
            </button>
          ))}
        </div>

        <div className="shop-body">
          <button type="button" className="filters-toggle" aria-expanded={filtersOpen} aria-controls="filters" onClick={() => setFiltersOpen((v) => !v)}>
            Filters{qualities.length + lights.length + colours.length ? ` (${qualities.length + lights.length + colours.length})` : ''}<span aria-hidden="true">{filtersOpen ? '−' : '+'}</span>
          </button>
          <aside id="filters" className={`filters${filtersOpen ? ' open' : ''}`} aria-label="Filters">
            <fieldset><legend>Quality</legend>
              {QUALITIES.map(([v, l]) => <label key={v} className="cb"><input type="checkbox" checked={qualities.includes(v)} onChange={() => toggle('quality', qualities, v)} />{l}<span>{all.filter((f) => f.quality === v).length}</span></label>)}
            </fieldset>
            <fieldset><legend>Light control</legend>
              {LIGHTS.map(([v, l], i) => <label key={v} className="cb"><input type="checkbox" checked={lights.includes(v)} onChange={() => toggle('light', lights, v)} />{l}<span className="lbar"><i style={{ width: `${[18, 45, 75, 96][i]}%` }} /></span></label>)}
            </fieldset>
            <fieldset><legend>Colour</legend>
              <div className="colour-grid">
                {shopColours.map((c) => (
                  <button key={c} type="button" aria-pressed={colours.includes(c)} aria-label={c} title={c} onClick={() => toggle('colour', colours, c)}>
                    <ColourDot name={c} size={32} ring={colours.includes(c)} />
                  </button>
                ))}
              </div>
            </fieldset>
            {active > 0 && <button type="button" className="link-btn" onClick={() => setSp(view ? new URLSearchParams({ view }) : new URLSearchParams(), { replace: true })}>Clear all ({active})</button>}
          </aside>

          <section className="results" aria-live="polite">
            <div className="results-bar">
              <b>{cat.ready ? `${list.length} result${list.length === 1 ? '' : 's'}` : 'Loading…'}</b>
              {[...qualities, ...lights, ...colours].map((v) => (
                <button key={v} type="button" className="fchip" onClick={() => {
                  if (qualities.includes(v)) toggle('quality', qualities, v); else if (lights.includes(v)) toggle('light', lights, v); else toggle('colour', colours, v);
                }}>{LIGHT_LABEL[v] ?? v[0].toUpperCase() + v.slice(1)} ×</button>
              ))}
              <label className="sort">Sort <select value={sort} onChange={(e) => set('sort', e.target.value === 'popular' ? null : e.target.value)}>{SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            </div>
            {cat.error && <p className="err">Fabrics could not load. Is the server running?</p>}
            {cat.ready && !cat.error && !all.length && <div className="empty"><b>No fabrics in the shop yet.</b><span className="muted">The owner adds them in Admin → Fabrics. For a demo shop, run <code>npm run seed:demo</code>.</span></div>}
            {cat.ready && all.length > 0 && !list.length && <div className="empty"><b>Nothing matches all of these.</b><span className="muted">Try fewer filters, or ask the AI stylist to suggest something close.</span></div>}
            <div className="fgrid">
              {list.map((f) => (<FabricCard key={f._id} f={f} />)).flatMap((card, i) => (i === 4 ? [<AiTile key="ai" />, card] : [card]))}
              {list.length > 0 && list.length <= 4 && <AiTile />}
            </div>
          </section>
        </div>

        <section id="compare" className="compare" aria-labelledby="cmp-title">
          <span className="eyebrow-num">Compare</span>
          <h2 id="cmp-title">Which quality is right for you?</h2>
          <table>
            <thead><tr><th scope="col"><span className="sr-only">Feature</span></th>
              {QUALITIES.map(([v, l]) => {
                const pick = cat.curtain.find((f) => f.quality === v);
                return <th key={v} scope="col">{pick && <img src={fabricPhoto(pick)} alt="" />}<b>{l}</b></th>;
              })}</tr></thead>
            <tbody>
              <tr><th scope="row">Price per metre</th>{QUALITIES.map(([v]) => { const p = cat.curtain.filter((f) => f.quality === v).map(priceOf); return <td key={v}>{p.length ? `From ₹${Math.min(...p).toLocaleString('en-IN')}` : '–'}</td>; })}</tr>
              <tr><th scope="row">Feel</th><td>Light</td><td>Medium weight</td><td>Heavy drape</td></tr>
              <tr><th scope="row">Best for</th><td>Rentals, kids’ rooms</td><td>Living rooms and bedrooms</td><td>Statement rooms</td></tr>
              <tr><th scope="row">Lining</th><td>Optional</td><td>Dim-out or blackout</td><td>Dim-out or blackout</td></tr>
            </tbody>
          </table>
        </section>
      </div>
    </>
  );
}

function FabricCard({ f }: { f: Fabric }) {
  return (
    <article className="fcard">
      <Link to={`/fabrics/${f.slug}`} className="fcard-img">
        <img src={fabricPhoto(f)} alt={`${f.name} curtain`} loading="lazy" />
        {f.inStock === false && <span className="oos">Out of stock</span>}
        {f.colours[0] && <span className="fcard-sw"><ColourDot name={f.colours[0].name} hex={f.colours[0].hex} size={52} /></span>}
      </Link>
      <div className="fcard-body">
        <div className="fcard-top"><Link to={`/fabrics/${f.slug}`}><b>{f.name}</b></Link><span>{fabricPrice(f)}</span></div>
        <span className="muted">{f.quality[0].toUpperCase() + f.quality.slice(1)} · {f.category === 'curtain' ? TYPE_LABEL[f.type] ?? f.type : f.category === 'sheer' ? 'Sheer' : 'Blind'} · {LIGHT_LABEL[f.lightControl]}</span>
        <div className="fcard-foot">
          <span className="dots">{f.colours.slice(0, 4).map((c) => <ColourDot key={c.name} name={c.name} hex={c.hex} size={14} />)}</span>
          {f.inStock === false ? <Link to={`/fabrics/${f.slug}`} className="btn-try">Ask us</Link> : <Link to={`/studio?fabric=${f.slug}`} className="btn-try">Try in studio</Link>}
        </div>
      </div>
    </article>
  );
}

function AiTile() {
  return (
    <Link to="/#stylist" className="ai-tile">
      <span className="ai-tile-icon"><Spark size={26} /></span>
      <b>Not sure which one?</b>
      <span>Tell the AI stylist about your room and light. Get three fabrics that fit.</span>
      <span className="pill">Ask the AI stylist <Chevron /></span>
    </Link>
  );
}
