import { useMemo } from 'react';
import { Link } from 'react-router';
import { SectionHead } from '../../components/SectionHead';
import { photo, swatch } from '../../lib/photos';
import { useCatalog } from '../../lib/catalog';
import { useEstimate, type EstimateWindow } from '../../hooks/useEstimate';
import { rupees } from '../../lib/format';

const STEPS = [
  ['See it on a real room', 'Switch rooms, open or close the curtains.'],
  ['Pick fabric and colour', 'Real swatches, price per metre on each.'],
  ['Add your window size', 'Or book a free visit and we measure.'],
  ['Get a line-by-line quote', 'Fabric, stitching, lining, track, fitting.'],
];

export function StudioPromo() {
  const cat = useCatalog();
  const honey = cat.curtain.find((f) => f.slug === 'honey-linen') ?? cat.curtain[0];
  const windows = useMemo<EstimateWindow[] | null>(() => (honey ? [{ room: 'Living', product: 'curtain', fabricId: honey._id, style: 'pinch_pleat', lining: 'standard', hardware: 'track', widthCm: 180, heightCm: 210 }] : null), [honey]);
  const { result } = useEstimate(windows, 0);
  const lines = result?.windows[0]?.lines ?? [];
  const sum = (re: RegExp) => lines.filter((l) => re.test(l.item)).reduce((s, l) => s + l.amount, 0);
  const fabric = honey ? sum(new RegExp(`^${honey.name}$`)) : 0;

  return (
    <section id="studio" className="sec sec-dark" aria-labelledby="studio-title">
      <div className="wrap stack">
        <SectionHead dark id="studio-title" num="03" label="Design & Quote" title="Design it. See the price. Instantly."
          right={<Link to="/studio" className="pill pill-lg">Open the studio</Link>} />
        <div className="studio-grid">
          <ol className="steps">
            {STEPS.map(([t, d], i) => <li key={t}><span className="step-n">{i + 1}</span><span><b>{t}</b><span>{d}</span></span></li>)}
          </ol>
          <div className="mock" aria-label="Preview of the Design and Quote studio">
            <div className="mock-dots" aria-hidden="true"><span /><span /><span /></div>
            <div className="mock-screen">
              <div className="mock-photo">
                <img src={photo('room-gold-living')} alt="Selected fabric shown in a living room" loading="lazy" />
                <span className="mock-chip">Living room · Half open</span>
              </div>
              <div className="mock-side">
                <b>Fabric · {honey?.name ?? 'Honey linen'}</b>
                <div className="mock-swatches">{['Honey', 'Sand', 'Stone', 'Olive'].map((c, i) => <img key={c} src={swatch(c)} alt="" className={i === 0 ? 'on' : ''} />)}</div>
                <b>Size</b>
                <div className="mock-size"><span className="on"><span>Width</span><b>180 cm</b></span><span><span>Height</span><b>210 cm</b></span></div>
                <div className="mock-lines">
                  <span><span>Fabric</span><span>{result ? rupees(fabric) : '…'}</span></span>
                  <span><span>Stitching + lining</span><span>{result ? rupees(sum(/Stitching|lining/i)) : '…'}</span></span>
                  <span><span>Track + fitting</span><span>{result ? rupees(sum(/track|rod|Fitting/i)) : '…'}</span></span>
                  <span className="mock-total"><span>Total</span><span>{result ? rupees(result.total) : '…'}</span></span>
                </div>
                <Link to="/studio" className="mock-cta">Get my quote</Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
