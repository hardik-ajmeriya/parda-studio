import { useEffect, useRef, type ReactNode } from 'react';
import { ApiError } from '../../lib/api';

export function AdminTop({ title, sub, children }: { title: string; sub: string; children?: ReactNode }) {
  return <header className="adm-top"><div><h1>{title}</h1><span className="muted">{sub}</span></div>{children && <div className="adm-top-actions">{children}</div>}</header>;
}

/** Modal sheet built on <dialog> (focus trap, Esc to close). */
export function Sheet({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} className={`sheet${wide ? ' sheet-wide' : ''}`} onClose={onClose} aria-label={title}>
      <div className="sheet-head"><h2>{title}</h2><button type="button" className="x-btn" aria-label="Close" onClick={() => ref.current?.close()}>×</button></div>
      {children}
    </dialog>
  );
}

export const errText = (e: unknown) => (e instanceof ApiError ? e.message : 'Could not reach the server');
export const fieldErrors = (e: unknown) => (e instanceof ApiError ? e.fields ?? {} : {});
export const dayLabel = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
export const dateShort = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '–');
export const ist = (days = 0) => new Date(Date.now() + days * 864e5 + 5.5 * 3600e3).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const waNumber = (p: string) => p.replace(/\D/g, '').replace(/^(\d{10})$/, '91$1');
