import { NavLink, Outlet } from 'react-router';
import { Logo } from '../components/Logo';
import { useAuth } from '../lib/auth';

const items = [['leads', 'Leads'], ['quotes', 'Quotes'], ['visits', 'Visits'], ['orders', 'Orders'], ['fabrics', 'Fabrics']] as const;

export function AdminLayout() {
  const { user, logout } = useAuth();
  return (
    <div className="admin">
      <aside className="admin-side">
        <div className="brand"><Logo />Parda Studio <span className="tag">Admin</span></div>
        <nav aria-label="Admin">{items.map(([to, label]) => <NavLink key={to} to={to}>{label}</NavLink>)}</nav>
        <div className="admin-user">
          <div><b>{user?.name}</b><span>{user?.role}</span></div>
          <button type="button" className="link-btn" onClick={logout}>Log out</button>
        </div>
      </aside>
      <section className="admin-main"><Outlet /></section>
    </div>
  );
}
