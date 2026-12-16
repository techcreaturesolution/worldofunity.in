import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from './api';
import type { Category, StoreSettings } from './types';

interface ShopState {
  settings: StoreSettings | null;
  categories: Category[];
}

const Ctx = createContext<ShopState>({ settings: null, categories: [] });

const CACHE_KEY = 'wou_shop_cache';

function readShopCache(): ShopState {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ShopState;
      if (parsed && Array.isArray(parsed.categories)) return parsed;
    }
  } catch {
    // ignore invalid cache
  }
  return { settings: null, categories: [] };
}

export function ShopProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ShopState>(readShopCache);
  useEffect(() => {
    Promise.all([api.get('/shop/settings'), api.get('/shop/categories')])
      .then(([s, c]) => {
        const next = { settings: s.data, categories: c.data.categories };
        setState(next);
        document.title = s.data.storeName;
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
      })
      .catch(() => {});
  }, []);
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useShop = () => useContext(Ctx);
