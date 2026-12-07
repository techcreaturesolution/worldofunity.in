import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export interface CartItem {
  sku: string;
  qty: number;
  name: string;
  slug: string;
  image: string;
  variant: string;
  price: number;
  mrp: number;
}

interface CartState {
  items: CartItem[];
  count: number;
  add: (item: CartItem) => void;
  setQty: (sku: string, qty: number) => void;
  remove: (sku: string) => void;
  clear: () => void;
}

const KEY = 'wou_cart';
const Ctx = createContext<CartState>({ items: [], count: 0, add: () => {}, setQty: () => {}, remove: () => {}, clear: () => {} });

const load = (): CartItem[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(load);
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(items)), [items]);

  const add = useCallback((item: CartItem) => {
    setItems((cur) => {
      const hit = cur.find((i) => i.sku === item.sku);
      if (hit) return cur.map((i) => (i.sku === item.sku ? { ...i, qty: Math.min(100, i.qty + item.qty) } : i));
      return [...cur, item];
    });
  }, []);
  const setQty = useCallback((sku: string, qty: number) => setItems((cur) => cur.map((i) => (i.sku === sku ? { ...i, qty: Math.max(1, Math.min(100, qty)) } : i))), []);
  const remove = useCallback((sku: string) => setItems((cur) => cur.filter((i) => i.sku !== sku)), []);
  const clear = useCallback(() => setItems([]), []);

  return <Ctx.Provider value={{ items, count: items.reduce((s, i) => s + i.qty, 0), add, setQty, remove, clear }}>{children}</Ctx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useCart = () => useContext(Ctx);
