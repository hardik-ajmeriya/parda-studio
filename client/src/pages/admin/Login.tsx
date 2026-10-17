import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../../lib/auth';
import { ApiError } from '../../lib/api';
import { Logo } from '../../components/Logo';

export function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/admin';
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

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

  return (
    <main className="login">
      <form className="login-card" onSubmit={onSubmit} noValidate>
        <div className="brand"><Logo />Parda Studio <span className="tag">Admin</span></div>
        <h1>Sign in</h1>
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
