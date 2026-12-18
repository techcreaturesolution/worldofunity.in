import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from './api';
import type { Category, StoreSettings } from './types';

interface ShopData {
  settings: StoreSettings | null;
  categories: Category[];
}

interface ShopState extends ShopData {
  refreshShop: () => Promise<void>;
}

const Ctx = createContext<ShopState>({ settings: null, categories: [], refreshShop: async () => {} });

const CACHE_KEY = 'wou_shop_cache';

function readShopCache(): ShopData {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ShopData;
      if (parsed && Array.isArray(parsed.categories)) return parsed;
    }
  } catch {
    // ignore invalid cache
  }
  return { settings: null, categories: [] };
}

async function fetchShopState(): Promise<ShopData | null> {
  try {
    const [s, c] = await Promise.all([api.get('/shop/settings'), api.get('/shop/categories')]);
    const next: ShopData = { settings: s.data, categories: c.data.categories };
    document.title = s.data.storeName;
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
    return next;
  } catch {
    return null;
  }
}

export function ShopProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ShopData>(readShopCache);

  const refreshShop = useCallback(async () => {
    const next = await fetchShopState();
    if (next) setState(next);
  }, []);

  useEffect(() => {
    let live = true;
    fetchShopState().then((next) => {
      if (live && next) setState(next);
    });
    return () => {
      live = false;
    };
  }, []);

  return <Ctx.Provider value={{ ...state, refreshShop }}>{children}</Ctx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useShop = () => useContext(Ctx);
