import { useRef } from 'react';
import { Link } from 'react-router';
import { SectionHead } from '../../components/SectionHead';
import { Chevron } from '../../components/Icons';
import { photo } from '../../lib/photos';

const ROOMS = [
  { img: 'room-gold-living', alt: 'Living room with gold curtains', label: 'Living room', title: 'Warm, full and elegant.', best: 'Best: lined curtain + sheer', q: 'room=living' },
  { img: 'room-grey-chair', alt: 'Bedroom corner with grey curtains', label: 'Bedroom', title: 'Dark when you sleep.', best: 'Best: blackout or dim-out', q: 'room=bedroom' },
  { img: 'room-white-chair', alt: 'Bright reading corner with sheer curtains', label: 'Study and office', title: 'Bright, without the glare.', best: 'Best: sheer or light filtering', q: 'room=study' },
  { img: 'room-arch-window', alt: 'Arched window with sheer and roman blind', label: 'Special windows', title: 'Arches, bays, tall glass.', best: 'Best: roman blind + sheer', q: 'type=blinds' },
  { img: 'room-teal-chair', alt: 'Teal and sand curtains with a lounge chair', label: 'Colour', title: 'Bold, but still calm.', best: 'Best: plain colour + sheer', q: 'colour=Teal' },
];

export function Rooms() {
  const rail = useRef<HTMLDivElement>(null);
  const move = (dir: 1 | -1) => rail.current?.scrollBy({ left: dir * 392, behavior: 'smooth' });
  return (
    <section id="rooms" className="sec" aria-labelledby="rooms-title">
      <div className="wrap">
        <SectionHead id="rooms-title" num="01" label="Rooms" title="Every room wants a different light." right={<>
          <Link to="/curtains" className="more">Shop all rooms<Chevron /></Link>
          <button type="button" className="round-btn" aria-label="Previous rooms" onClick={() => move(-1)}><Chevron size={18} dir="left" /></button>
          <button type="button" className="round-btn" aria-label="Next rooms" onClick={() => move(1)}><Chevron size={18} /></button>
        </>} />
      </div>
      <div className="rail" ref={rail}>
        {ROOMS.map((r) => (
          <Link key={r.label} to={`/curtains?${r.q}`} className="room-card">
            <img src={photo(r.img)} alt={r.alt} loading="lazy" />
            <span className="card-shade" aria-hidden="true" />
            <span className="room-text"><span>{r.label}</span><b>{r.title}</b><span>{r.best}</span></span>
          </Link>
        ))}
      </div>
    </section>
  );
}
