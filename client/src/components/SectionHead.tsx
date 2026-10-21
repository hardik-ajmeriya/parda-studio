import type { ReactNode } from 'react';

/** "01 · Rooms" eyebrow + big title + optional right side (link, buttons, text). */
export function SectionHead({ num, label, title, right, dark = false, id }: { num: string; label: string; title: ReactNode; right?: ReactNode; dark?: boolean; id?: string }) {
  return (
    <div className={`shead${dark ? ' shead-dark' : ''}`}>
      <div className="shead-text">
        <span className="eyebrow-num"><span>{num}</span> · {label}</span>
        <h2 id={id}>{title}</h2>
      </div>
      {right && <div className="shead-right">{right}</div>}
    </div>
  );
}
