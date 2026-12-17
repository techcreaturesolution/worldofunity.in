import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from './api';
import { useAuth } from './auth';

interface WishlistState {
  ids: Set<string>;
  count: number;
  has: (id?: string) => boolean;
  toggle: (id: string) => Promise<boolean>;
  sync: (ids: string[]) => void;
}

const EMPTY = new Set<string>();
const CACHE_KEY = 'wou_wishlist_ids';
const Ctx = createContext<WishlistState>({
  ids: EMPTY,
  count: 0,
  has: () => false,
  toggle: async () => false,
  sync: () => {},
});

function readCache(): Set<string> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return EMPTY;
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.filter((x): x is string => typeof x === 'string')) : EMPTY;
  } catch {
    return EMPTY;
  }
}

function writeCache(set: Set<string>) {
  try {
    if (set.size) localStorage.setItem(CACHE_KEY, JSON.stringify([...set]));
    else localStorage.removeItem(CACHE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [rawIds, setRawIds] = useState<Set<string>>(readCache);
  const isCustomer = user?.kind === 'customer';

  useEffect(() => {
    if (!isCustomer) {
      writeCache(EMPTY);
      return;
    }
    let live = true;
    api
      .get('/account/wishlist')
      .then((r) => {
        if (!live) return;
        const next = new Set<string>(Array.isArray(r.data.ids) ? r.data.ids : []);
        setRawIds(next);
        writeCache(next);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [isCustomer]);

  const ids = isCustomer ? rawIds : EMPTY;

  const has = useCallback((id?: string) => Boolean(id && ids.has(id)), [ids]);

  const sync = useCallback((nextList: string[]) => {
    const next = new Set(nextList);
    setRawIds(next);
    writeCache(next);
  }, []);

  const toggle = useCallback(async (id: string) => {
    const r = await api.post(`/account/wishlist/${id}`);
    const inWishlist = Boolean(r.data.inWishlist);
    setRawIds((prev) => {
      const next = new Set(prev);
      if (inWishlist) next.add(id);
      else next.delete(id);
      writeCache(next);
      return next;
    });
    return inWishlist;
  }, []);

  const value = useMemo<WishlistState>(() => ({ ids, count: ids.size, has, toggle, sync }), [ids, has, toggle, sync]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useWishlist = () => useContext(Ctx);
