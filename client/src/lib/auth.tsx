import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { isAxiosError } from 'axios';
import { api, USER_CACHE_KEY } from './api';
import type { User } from './types';

interface AuthState {
  user: User | null;
  loading: boolean;
  setSession: (user: User) => void;
  updateUser: (user: User) => void;
  logout: () => void;
  can: (perm: string) => boolean;
}

const Ctx = createContext<AuthState>({ user: null, loading: true, setSession: () => {}, updateUser: () => {}, logout: () => {}, can: () => false });

function readUserCache(): User | null {
  try {
    const raw = localStorage.getItem(USER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<User>;
    if (
      parsed &&
      typeof parsed.id === 'string' &&
      typeof parsed.name === 'string' &&
      (parsed.kind === 'customer' || parsed.kind === 'staff') &&
      Array.isArray(parsed.permissions)
    ) {
      return parsed as User;
    }
  } catch {
    // ignore corrupt cache
  }
  return null;
}

function writeUserCache(u: User | null): void {
  try {
    if (u) localStorage.setItem(USER_CACHE_KEY, JSON.stringify(u));
    else localStorage.removeItem(USER_CACHE_KEY);
  } catch {
    // ignore storage quota errors
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => readUserCache());
  // Only block rendering with spinner when no cached user exists (and let /auth/me confirm the httpOnly cookie).
  const [loading, setLoading] = useState<boolean>(() => !readUserCache());

  useEffect(() => {
    // Clean up any legacy bearer token stored before httpOnly cookie migration.
    try {
      localStorage.removeItem('wou_token');
    } catch {
      // ignore storage errors
    }
    api
      .get('/auth/me')
      .then((r) => {
        const next = r.data.user ?? null;
        setUser(next);
        writeUserCache(next);
      })
      .catch((err) => {
        const status = isAxiosError(err) ? err.response?.status : undefined;
        // Only wipe cached profile when auth is actually rejected (401/403).
        if (status === 401 || status === 403 || !readUserCache()) {
          writeUserCache(null);
          setUser(null);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const setSession = useCallback((u: User) => {
    writeUserCache(u);
    setUser(u);
    setLoading(false);
  }, []);
  const updateUser = useCallback((u: User) => {
    writeUserCache(u);
    setUser(u);
  }, []);
  const logout = useCallback(() => {
    api.post('/auth/logout').catch(() => {});
    writeUserCache(null);
    setUser(null);
    setLoading(false);
  }, []);
  const can = useCallback((perm: string) => Boolean(user?.kind === 'staff' && (user.isOwner || user.permissions.includes(perm))), [user]);

  return <Ctx.Provider value={{ user, loading, setSession, updateUser, logout, can }}>{children}</Ctx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(Ctx);
