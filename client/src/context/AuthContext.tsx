import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, getToken, setToken } from '../lib/api';

type AuthStatus = 'loading' | 'authenticated' | 'guest';

interface AuthContextValue {
  status: AuthStatus;
  login: (password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>(() => (getToken() ? 'loading' : 'guest'));

  const logout = useCallback(() => {
    setToken(null);
    setStatus('guest');
  }, []);

  // Check an existing token once when the app loads.
  useEffect(() => {
    if (!getToken()) {
      setStatus('guest');
      return;
    }
    let cancelled = false;
    api
      .me()
      .then(() => {
        if (!cancelled) setStatus('authenticated');
      })
      .catch(() => {
        if (cancelled) return;
        setToken(null);
        setStatus('guest');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // An expired or invalid token on any admin request signs the admin out.
  useEffect(() => {
    const onUnauthorized = () => logout();
    window.addEventListener('smartfaq:unauthorized', onUnauthorized);
    return () => window.removeEventListener('smartfaq:unauthorized', onUnauthorized);
  }, [logout]);

  const login = useCallback(async (password: string) => {
    const result = await api.login(password);
    setToken(result.token);
    setStatus('authenticated');
  }, []);

  const value = useMemo<AuthContextValue>(() => ({ status, login, logout }), [status, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}
