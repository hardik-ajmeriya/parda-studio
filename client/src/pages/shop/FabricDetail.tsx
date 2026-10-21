import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../../lib/api';
import { useCatalog, fabricPrice, LIGHT_BAR, LIGHT_LABEL, TYPE_LABEL, type Fabric } from '../../lib/catalog';
import { fabricPhoto, photo, swatch, SWATCHES } from '../../lib/photos';
import { rupees } from '../../lib/format';
import { useEstimate } from '../../hooks/useEstimate';
import { whatsappLink } from '../../config/site';
import { ColourDot } from '../../components/ColourDot';
import { Chevron } from '../../components/Icons';
import '../../styles/home.css';
import '../../styles/shop.css';

type Lang = 'en' | 'gu' | 'hi';

export function FabricDetail() {
  const { slug = '' } = useParams();
  const cat = useCatalog();
  const [f, setF] = useState<Fabric | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [img, setImg] = useState(0);
  const [colour, setColour] = useState(0);
  const [lang, setLang] = useState<Lang>('en');

  useEffect(() => {
    setF(null); setError(null); setImg(0); setColour(0);
    api<Fabric>(`/fabrics/${slug}`).then((x) => { setF(x); document.title = `${x.name} · Parda Studio`; }).catch((e) => setError(e.message));
  }, [slug]);

  const gallery = useMemo(() => {
    if (!f) return [];
    const list = [{ src: fabricPhoto(f), alt: `${f.name} in a room`, label: 'In a room' }];
    for (const i of f.images ?? []) if (i.url.startsWith('/uploads/') && i.url !== list[0].src) list.push({ src: i.url, alt: f.name, label: i.kind === 'closeup' ? 'Close-up' : 'Photo' });
    for (const c of f.colours) if (SWATCHES.includes(c.name)) list.push({ src: swatch(c.name), alt: `${c.name} colour close-up`, label: c.name });
    if (f.category !== 'blind') list.push({ src: photo(f.category === 'sheer' ? 'sheer-window-floor' : 'fab-beige-swirl'), alt: 'Drape', label: 'Drape' });
    return list;
  }, [f]);

  const isBlind = f?.category === 'blind';
  const est = useEstimate(f ? [{ room: 'Window', product: isBlind ? 'blinds' : f.category === 'sheer' ? 'sheer' : 'curtain', fabricId: f._id,
    style: 'pinch_pleat', lining: 'none', hardware: 'track', widthCm: 180, heightCm: 210 }] : null, 0);

  if (error) return <section className="soon"><div className="wrap"><h1>Fabric not found</h1><p className="lead"><Link to="/curtains">See all fabrics</Link></p></div></section>;
  if (!f) return <div className="center-note">Loading…</div>;

  const desc = f.description?.[lang] || f.description?.en;
  const pairs = f.category === 'curtain' ? cat.sheer.slice(0, 2).concat(cat.curtain.filter((x) => x.lightControl === 'blackout' && x._id !== f._id).slice(0, 1))
    : cat.curtain.filter((x) => x.quality === f.quality).slice(0, 3);
  const similar = [...cat.curtain, ...cat.sheer].filter((x) => x._id !== f._id && x.category === f.category && (x.quality === f.quality || x.lightControl === f.lightControl)).slice(0, 4);
  const specs: [string, string | undefined][] = [
    ['Width', f.widthCm ? `${f.widthCm} cm wide roll` : undefined], ['Made of', f.composition], ['Light', LIGHT_LABEL[f.lightControl]],
    ['Look', TYPE_LABEL[f.type] ?? f.type], ['Care', f.care], ['Best for', f.bestFor?.length ? f.bestFor.join(', ') : undefined],
  ];

  return (
    <>
      <div className="subbar"><div className="subbar-inner"><b>{f.name}</b><nav aria-label="Price"><span className="muted small">{fabricPrice(f)}</span></nav>
        <Link to={`/studio?fabric=${f.slug}`} className="pill pill-small">Design with this fabric</Link></div></div>
      <div className="wrap fdetail">
        <nav className="crumbs" aria-label="Breadcrumb"><Link to="/">Home</Link> › <Link to={`/curtains${f.category === 'sheer' ? '?type=sheer' : f.category === 'blind' ? '?type=blinds' : ''}`}>{f.category === 'sheer' ? 'Sheers' : f.category === 'blind' ? 'Blinds' : 'Curtains'}</Link> › <span>{f.name}</span></nav>
        <div className="fd-grid">
          <div className="fd-gallery">
            <div className="fd-main"><img key={gallery[img]?.src} src={gallery[img]?.src} alt={gallery[img]?.alt} /><span className="glass preview-chip">{gallery[img]?.label}</span></div>
            <div className="fd-thumbs" role="tablist" aria-label="Photos">
              {gallery.map((g, i) => <button key={g.src + i} type="button" role="tab" aria-selected={img === i} onClick={() => setImg(i)}><img src={g.src} alt="" /><span>{g.label}</span></button>)}
            </div>
          </div>
          <div className="fd-info">
            <span className="chip">{f.quality[0].toUpperCase() + f.quality.slice(1)} · {TYPE_LABEL[f.type] ?? f.type}</span>
            <h1>{f.name}</h1>
            {desc ? (
              <div className="fd-desc">
                {(f.description?.gu || f.description?.hi) && (
                  <div className="lang-tabs" role="group" aria-label="Description language">
                    {(['en', 'gu', 'hi'] as Lang[]).filter((l) => f.description?.[l]).map((l) => <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)}>{{ en: 'English', gu: 'ગુજરાતી', hi: 'हिन्दी' }[l]}</button>)}
                  </div>)}
                <p className={`lead ${lang}`} lang={lang}>{desc}</p>
              </div>
            ) : <p className="lead">{LIGHT_LABEL[f.lightControl]} {f.category === 'blind' ? 'blind' : 'fabric'}, made to measure for your window.</p>}
            <p className="fd-price"><b>{fabricPrice(f)}</b><span className="muted"> · about {est.result ? rupees(est.result.total) : '…'} for a 180 × 210 cm window, {isBlind ? 'fitted' : 'stitched and fitted'}</span></p>
            {f.colours.length > 0 && <div className="fd-colours"><span><b>Colour</b> · {f.colours[colour]?.name}</span>
              <div>{f.colours.map((c, i) => <button key={c.name} type="button" aria-label={c.name} aria-pressed={colour === i} onClick={() => { setColour(i); const gi = gallery.findIndex((g) => g.label === c.name); if (gi >= 0) setImg(gi); }}><ColourDot name={c.name} hex={c.hex} size={36} ring={colour === i} /></button>)}</div></div>}
            <div className="fd-light"><span><b>Light control</b><span>{LIGHT_LABEL[f.lightControl]}</span></span><span className="bar"><span style={{ width: `${LIGHT_BAR[f.lightControl] ?? 45}%` }} /></span></div>
            {f.inStock === false ? (<>
              <p className="fd-oos" role="status"><b>Out of stock right now.</b> Ask us when it’s back, or for a close match we have today.</p>
              <a href={whatsappLink(`Hi, when will ${f.name} be back in stock?`)} className="pill pill-lg wide">Ask on WhatsApp</a>
              <Link to={`/curtains?light=${f.lightControl}`} className="pill pill-lg wide pill-outline">See similar fabrics</Link>
            </>) : (<>
              <Link to={`/studio?fabric=${f.slug}`} className="pill pill-lg wide">Design &amp; quote with this fabric</Link>
              <a href={whatsappLink(`Hi, I'm interested in ${f.name}.`)} className="pill pill-lg wide pill-outline">Ask about it on WhatsApp</a>
            </>)}
            <div className="fd-perks"><span>Free sample at your visit</span><span>Stitched to your size</span><span>Fitting included</span></div>
            <table className="specs"><tbody>{specs.filter(([, v]) => v).map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>)}</tbody></table>
          </div>
        </div>
      </div>
      {pairs.length > 0 && (
        <section className="sec sec-grey"><div className="wrap stack">
          <div className="shead"><div className="shead-text"><span className="eyebrow-num">Complete the look</span><h2>Pairs well with.</h2></div></div>
          <div className="fgrid four">{pairs.map((p) => <MiniCard key={p._id} f={p} />)}</div>
        </div></section>
      )}
      {similar.length > 0 && (
        <section className="sec"><div className="wrap stack">
          <div className="shead"><div className="shead-text"><span className="eyebrow-num">Similar</span><h2>You may also like.</h2></div><div className="shead-right"><Link to="/curtains" className="more">See all<Chevron /></Link></div></div>
          <div className="fgrid four">{similar.map((p) => <MiniCard key={p._id} f={p} />)}</div>
        </div></section>
      )}
    </>
  );
}

function MiniCard({ f }: { f: Fabric }) {
  return (
    <Link to={`/fabrics/${f.slug}`} className="mini">
      <img src={fabricPhoto(f)} alt="" loading="lazy" />
      <b>{f.name}</b><span className="muted">{LIGHT_LABEL[f.lightControl]} · {fabricPrice(f)}</span>
    </Link>
  );
}
