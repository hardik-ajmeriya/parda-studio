import { SectionHead } from '../../components/SectionHead';
import { photo } from '../../lib/photos';

const TYPES = [
  { img: 'sheer-window-floor', alt: 'Sheer curtain glowing with daylight', name: 'Sheer', tag: 'Lets most light in', bar: 18, text: 'Privacy by day, soft glow.' },
  { img: 'room-white-chair', alt: 'Light filtering curtain in a bright room', name: 'Light filtering', tag: 'Softens glare', bar: 45, text: 'Bright room, no harsh sun.' },
  { img: 'room-grey-chair', alt: 'Dim-out grey curtain', name: 'Dim-out', tag: 'Keeps it cool', bar: 75, text: 'Great for west-facing rooms.' },
  { img: 'pink-blue', alt: 'Blackout curtains in pink and blue', name: 'Blackout', tag: 'Darkest', bar: 96, text: 'Bedrooms, home theatres.' },
];

export function Light() {
  return (
    <section id="light" className="sec" aria-labelledby="light-title">
      <div className="wrap stack">
        <SectionHead id="light-title" num="04" label="Light" title="How much light do you want in?"
          right={<p className="muted side-note">Most homes need two layers: a sheer for the day and a heavier curtain for the evening.</p>} />
        <div className="light-grid">
          {TYPES.map((t) => (
            <figure key={t.name} className="light-item">
              <img src={photo(t.img)} alt={t.alt} loading="lazy" />
              <figcaption>
                <span className="light-head"><b>{t.name}</b><span>{t.tag}</span></span>
                <span className="bar" role="img" aria-label={`Blocks about ${t.bar}% of light`}><span style={{ width: `${t.bar}%` }} /></span>
                <span className="muted">{t.text}</span>
              </figcaption>
            </figure>
          ))}
        </div>
        <p className="fine">Bars show how much light each type blocks (typical). See it in your own light at the free visit.</p>
      </div>
    </section>
  );
}
