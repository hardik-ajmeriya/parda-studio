import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../../lib/auth';
import { ApiError, api } from '../../lib/api';
import { Logo } from '../../components/Logo';

export function Login() {
  const { user, login, demoLogin } = useAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/admin';
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState<{ enabled: boolean; resetsEveryHours?: number; roles?: { role: 'owner' | 'staff' | 'fitter'; name: string }[] } | null>(null);
  useEffect(() => { api<typeof demo>('/demo').then(setDemo).catch(() => setDemo(null)); }, []);

  if (user) return <Navigate to={from} replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null); setFields({});
    try {
      await login(phone, password);
      navigate(from, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) { setError(err.message); setFields(err.fields ?? {}); }
      else setError('Could not reach the server');
    } finally { setBusy(false); }
  }

  async function tryDemo(role: 'owner' | 'staff' | 'fitter') {
    setBusy(true); setError(null);
    try {
      await demoLogin(role);
      navigate(role === 'fitter' ? '/admin/visits' : from, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the server. It may be waking up: try again in 30 seconds.');
    } finally { setBusy(false); }
  }
  const ROLE_NOTE = { owner: 'Everything', staff: 'No settings', fitter: 'Own visits' } as const;

  return (
    <main className="login">
      <form className="login-card" onSubmit={onSubmit} noValidate>
        <div className="brand"><Logo />Parda Studio <span className="tag">Admin</span></div>
        <h1>Sign in</h1>
        {demo?.enabled && (
          <>
            <div className="demo-try">
              <b>Try the demo</b>
              <span className="muted small">One tap, no password. Sample data resets every {demo.resetsEveryHours} hours, so change anything you like.</span>
              <div className="roles">
                {demo.roles?.map((r) => (
                  <button key={r.role} type="button" disabled={busy} onClick={() => tryDemo(r.role)}>
                    {r.role[0].toUpperCase() + r.role.slice(1)}<span>{ROLE_NOTE[r.role]}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="login-or">or sign in with your account</div>
          </>
        )}
        <label>Mobile number
          <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="username" placeholder="+91…" aria-invalid={!!fields.phone} />
          {fields.phone && <small className="err">{fields.phone}</small>}
        </label>
        <label>Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" aria-invalid={!!fields.password} />
          {fields.password && <small className="err">{fields.password}</small>}
        </label>
        {error && <p className="err" role="alert">{error}</p>}
        <button className="pill" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  );
}
