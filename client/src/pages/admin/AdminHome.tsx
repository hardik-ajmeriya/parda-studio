import { useAuth } from '../../lib/auth';

export function AdminHome() {
  const { user } = useAuth();
  return (
    <div className="admin-page">
      <h1>Leads</h1>
      <p className="lead">Signed in as {user?.name} ({user?.role}). The leads screen is built after the 03-leads API.</p>
    </div>
  );
}
