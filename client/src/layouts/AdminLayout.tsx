import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import { Logo } from '../components/Logo';
import { useAuth } from '../lib/auth';
import { api } from '../lib/api';
import '../styles/admin.css';

const I = (d: string) => <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
const ITEMS = [
  ['leads', 'Leads', 'M4 5h16v11H8l-4 4z'],
  ['quotes', 'Quotes', 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5'],
  ['visits', 'Visits', 'M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12zM12 6.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z'],
  ['orders', 'Orders', 'M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10'],
  ['fabrics', 'Fabrics', 'M5 4h14v16H5zM9 4v16M13 4v16'],
] as const;

export function AdminLayout() {
  const { user, logout } = useAuth();
  const [newLeads, setNewLeads] = useState<number | null>(null);
  useEffect(() => {
    api<{ counts: Record<string, number> }>('/admin/leads?limit=1').then((r) => setNewLeads(r.counts.new)).catch(() => {});
  }, []);
  useEffect(() => { document.title = 'Admin · Parda Studio'; }, []);

  return (
    <div className="adm">
      <aside className="adm-side">
        <div className="adm-brand"><Logo /><b>Parda Studio</b><span className="tag">Admin</span></div>
        <nav aria-label="Admin">
          {ITEMS.map(([to, label, d]) => (
            <NavLink key={to} to={to} className="adm-nav">{I(d)}<span>{label}</span>{to === 'leads' && !!newLeads && <em>{newLeads}</em>}</NavLink>
          ))}
        </nav>
        <div className="adm-user">
          <span className="avatar sm" aria-hidden="true">{user?.name?.[0] ?? '?'}</span>
          <span><b>{user?.name}</b><span>{user?.role}</span></span>
          <button type="button" className="link-btn" onClick={logout}>Log out</button>
        </div>
      </aside>
      <main className="adm-main"><Outlet /></main>
    </div>
  );
}
