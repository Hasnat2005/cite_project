import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { apiFetch, clearSession, getToken, setToken } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function boot() {
      const token = getToken();
      if (!token) { setLoading(false); return; }
      try {
        const data = await apiFetch('/auth/me');
        if (!cancelled) setUser(data.user);
      } catch (e) {
        clearSession();
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    boot();
    return () => { cancelled = true; };
  }, []);

  const login = async (identifier, password) => {
    const data = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password })
    });
    setToken(data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try { await apiFetch('/auth/logout', { method: 'POST' }); } catch (_) {}
    clearSession();
    setUser(null);
  };

  const value = useMemo(() => ({ user, loading, login, logout, isAuthenticated: !!user }), [user, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
