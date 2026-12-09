import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import api, { getErrorMessage } from '../api/client';

const AuthContext = createContext(null);

function readStoredUser() {
  try {
    const raw = localStorage.getItem('eyvora_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('eyvora_token'));
  const [user, setUser] = useState(() => readStoredUser());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function bootstrap() {
      if (!token) {
        if (mounted) setLoading(false);
        return;
      }
      try {
        const { data } = await api.get('/api/auth/me');
        if (!mounted) return;
        setUser(data);
        localStorage.setItem('eyvora_user', JSON.stringify(data));
      } catch {
        if (!mounted) return;
        localStorage.removeItem('eyvora_token');
        localStorage.removeItem('eyvora_user');
        setToken(null);
        setUser(null);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    bootstrap();
    return () => { mounted = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const persistAuth = (auth) => {
    const nextToken = auth?.token || auth?.accessToken || null;
    const nextUser = auth?.user || null;
    if (nextToken) localStorage.setItem('eyvora_token', nextToken);
    if (nextUser) localStorage.setItem('eyvora_user', JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  };

  const login = async (payload) => {
    const { data } = await api.post('/api/auth/login', payload);
    persistAuth(data);
    return data;
  };

  const register = async (payload) => {
    const { data } = await api.post('/api/auth/register', payload);
    persistAuth(data);
    return data;
  };

  const logout = async () => {
    try { await api.post('/api/auth/logout'); } catch { /* stateless */ }
    localStorage.removeItem('eyvora_token');
    localStorage.removeItem('eyvora_user');
    setToken(null);
    setUser(null);
  };

  const refreshMe = async () => {
    const { data } = await api.get('/api/users/me');
    setUser(data);
    localStorage.setItem('eyvora_user', JSON.stringify(data));
    return data;
  };

  const value = useMemo(() => {
    const role = (user?.role || '').toLowerCase();
    return {
      token,
      user,
      loading,
      isAuthenticated: !!token && !!user,
      isAdmin: role === 'admin' || role === 'super_admin',
      isDealer: role === 'dealer' || role === 'seller',
      login,
      register,
      logout,
      refreshMe,
      setUser,
      getErrorMessage,
    };
  }, [token, user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
