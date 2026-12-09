import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { authApi } from '../api/auth.js';
import { clearAuth, readAuth, writeAuth } from '../api/storage.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(() => readAuth());
  const [loading, setLoading] = useState(() => Boolean(readAuth()?.token));

  // Validate a stored token once on boot. A stale/disabled account is cleared.
  useEffect(() => {
    const stored = readAuth();
    if (!stored?.token) {
      setLoading(false);
      return undefined;
    }

    let alive = true;
    authApi
      .me()
      .then(({ user }) => {
        if (!alive) return;
        const next = { token: stored.token, user };
        writeAuth(next);
        setAuth(next);
      })
      .catch(() => {
        if (!alive) return;
        clearAuth();
        setAuth(null);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, []);

  // The API client dispatches this when any request returns 401.
  useEffect(() => {
    const handleUnauthorized = () => {
      clearAuth();
      setAuth(null);
    };
    window.addEventListener('quizblitz:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('quizblitz:unauthorized', handleUnauthorized);
  }, []);

  const persist = useCallback((data) => {
    const next = { token: data.token, user: data.user };
    writeAuth(next);
    setAuth(next);
    return data.user;
  }, []);

  const login = useCallback(
    async (credentials) => {
      const data = await authApi.login(credentials);
      return persist(data);
    },
    [persist],
  );

  const register = useCallback(
    async (payload) => {
      const data = await authApi.register(payload);
      return persist(data);
    },
    [persist],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Logout locally even if the network call fails.
    }
    clearAuth();
    setAuth(null);
  }, []);

  const value = useMemo(
    () => ({
      user: auth?.user ?? null,
      token: auth?.token ?? null,
      loading,
      login,
      register,
      logout,
    }),
    [auth, loading, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>.');
  }
  return context;
}

/** Where to send a user after auth based on their role. */
export const homeFor = (user) => (user?.role === 'ADMIN' ? '/admin' : '/host/quizzes');
