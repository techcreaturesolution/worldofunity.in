import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { isAxiosError } from 'axios';
import { api, TOKEN_KEY, USER_CACHE_KEY } from './api';
import type { User } from './types';

interface AuthState {
  user: User | null;
  loading: boolean;
  setSession: (token: string, user: User) => void;
  updateUser: (user: User) => void;
  logout: () => void;
  can: (perm: string) => boolean;
}

const Ctx = createContext<AuthState>({ user: null, loading: true, setSession: () => {}, updateUser: () => {}, logout: () => {}, can: () => false });

function readUserCache(): User | null {
  try {
    if (!localStorage.getItem(TOKEN_KEY)) {
      localStorage.removeItem(USER_CACHE_KEY);
      return null;
    }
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
  // Only block with loading spinner when a token exists and we have no cached user yet
  const [loading, setLoading] = useState<boolean>(() => Boolean(localStorage.getItem(TOKEN_KEY)) && !readUserCache());

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return;
    api
      .get('/auth/me')
      .then((r) => {
        setUser(r.data.user);
        writeUserCache(r.data.user);
      })
      .catch((err) => {
        const status = isAxiosError(err) ? err.response?.status : undefined;
        // Only wipe session when auth is actually rejected (401/403), or if there was no cached user
        if (status === 401 || status === 403 || !readUserCache()) {
          localStorage.removeItem(TOKEN_KEY);
          writeUserCache(null);
          setUser(null);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const setSession = useCallback((token: string, u: User) => {
    localStorage.setItem(TOKEN_KEY, token);
    writeUserCache(u);
    setUser(u);
    setLoading(false);
  }, []);
  const updateUser = useCallback((u: User) => {
    writeUserCache(u);
    setUser(u);
  }, []);
  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    writeUserCache(null);
    setUser(null);
    setLoading(false);
  }, []);
  const can = useCallback((perm: string) => Boolean(user?.kind === 'staff' && (user.isOwner || user.permissions.includes(perm))), [user]);

  return <Ctx.Provider value={{ user, loading, setSession, updateUser, logout, can }}>{children}</Ctx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(Ctx);
