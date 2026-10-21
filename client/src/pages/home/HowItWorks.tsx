import { SectionHead } from '../../components/SectionHead';
import { photo } from '../../lib/photos';
import { SITE } from '../../config/site';

const STEPS = [
  { img: 'room-arch-window', day: 'Day 1 · Free', title: '1. We measure', text: 'Every window, at your home.' },
  { img: 'cushions-colour', day: 'Day 1', title: '2. You choose', text: 'Feel real samples, confirm the quote.' },
  { img: 'fab-beige-swirl', day: `Day 2 to ${SITE.stitchDays}`, title: '3. We stitch', text: 'Made to your exact size.' },
  { img: 'sheer-border-room', day: `Day ${SITE.stitchDays}`, title: '4. We fit', text: 'Tracks, rods and curtains, done.' },
];

export function HowItWorks() {
  return (
    <section className="sec sec-grey" aria-labelledby="how-title">
      <div className="wrap stack">
        <SectionHead id="how-title" num="06" label="How it works" title="From measuring tape to finished room." />
        <ol className="how-grid">
          {STEPS.map((s) => (
            <li key={s.title}>
              <img src={photo(s.img)} alt="" loading="lazy" />
              <span><span className="blue-label">{s.day}</span><b>{s.title}</b><span className="muted">{s.text}</span></span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
