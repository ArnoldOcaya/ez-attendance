import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setAuthErrorHandler, setToken } from './api';
import { storage } from './storage';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const saveUser = useCallback(async (next) => {
    setUser(next);
    await storage.set('user', JSON.stringify(next));
  }, []);

  const clearSession = useCallback(async () => {
    setToken(null);
    setUser(null);
    await Promise.all([storage.remove('token'), storage.remove('user')]);
  }, []);

  useEffect(() => {
    setAuthErrorHandler((code) => {
      if (code === 'UNAUTHENTICATED') {
        clearSession();
      } else if (code === 'PASSWORD_CHANGE_REQUIRED') {
        setUser((current) => current && { ...current, mustChangePassword: true });
      }
    });

    (async () => {
      try {
        const [token, saved] = await Promise.all([storage.get('token'), storage.get('user')]);
        if (token && saved) {
          setToken(token);
          setUser(JSON.parse(saved));
          // Refresh in the background, so the app still opens when offline.
          api('/me').then((data) => saveUser(data.user)).catch(() => {});
        }
      } catch {
        await clearSession().catch(() => {});
      } finally {
        setReady(true);
      }
    })();
  }, [clearSession, saveUser]);

  const value = useMemo(() => ({
    user,
    ready,
    signIn: async (username, password) => {
      const data = await api('/auth/login', { username, password });
      setToken(data.token);
      await storage.set('token', data.token);
      await saveUser(data.user);
    },
    changePassword: async (currentPassword, newPassword) => {
      const data = await api('/auth/password', { currentPassword, newPassword });
      await saveUser(data.user);
    },
    signOut: async () => {
      // Sign out on this device even if the server cannot be reached.
      await api('/auth/logout', {}).catch(() => {});
      await clearSession();
    },
  }), [user, ready, saveUser, clearSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
