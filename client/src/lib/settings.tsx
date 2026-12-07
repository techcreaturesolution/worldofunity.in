import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from './api';
import type { Category, StoreSettings } from './types';

interface ShopState {
  settings: StoreSettings | null;
  categories: Category[];
}

const Ctx = createContext<ShopState>({ settings: null, categories: [] });

export function ShopProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ShopState>({ settings: null, categories: [] });
  useEffect(() => {
    Promise.all([api.get('/shop/settings'), api.get('/shop/categories')])
      .then(([s, c]) => {
        setState({ settings: s.data, categories: c.data.categories });
        document.title = s.data.storeName;
      })
      .catch(() => {});
  }, []);
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useShop = () => useContext(Ctx);
