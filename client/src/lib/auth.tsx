import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { api, post, setAccessToken } from './api';

export interface User { _id: string; name: string; phone: string; role: 'owner' | 'staff' | 'fitter' }
interface AuthState {
  user: User | null;
  ready: boolean;
  login: (phone: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  // On page load, try the refresh cookie so the admin stays logged in after a reload.
  useEffect(() => {
    post<{ accessToken: string; user: User }>('/auth/refresh')
      .then((r) => { setAccessToken(r.accessToken); setUser(r.user); })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const login = useCallback(async (phone: string, password: string) => {
    const r = await post<{ accessToken: string; user: User }>('/auth/login', { phone, password });
    setAccessToken(r.accessToken);
    setUser(r.user);
  }, []);

  const logout = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => {});
    setAccessToken(null);
    setUser(null);
  }, []);

  return <AuthContext.Provider value={{ user, ready, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <div className="center-note">Loading…</div>;
  if (!user) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}
