import { api } from './api';
import type { Brand, Category, Product } from './types';

export interface ShopOffer {
  _id?: string;
  code: string;
  description: string;
  type?: string;
  value?: number;
  minOrder?: number;
}

export interface ListingResult {
  category: Category | null;
  items: Product[];
  total: number;
  page: number;
  pages: number;
  priceRange: { min: number; max: number };
}

export interface ShopStore {
  _id: string;
  name: string;
  code: string;
  phone: string;
  address: { line1: string; line2: string; city: string; state: string; pincode: string };
}

export const HOME_CACHE_KEY = 'wou_home_cache';
const META_TTL_MS = 300_000;
const LISTING_TTL_MS = 60_000;
const MAX_LISTING_ENTRIES = 30;

function readHomeFallback<T>(pick: (parsed: Record<string, unknown>) => T | undefined): T | null {
  try {
    const raw = localStorage.getItem(HOME_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return pick(parsed) ?? null;
  } catch {
    return null;
  }
}

function createResourceCache<T>(ttlMs: number, fallback: () => T | null) {
  let mem: { data: T; at: number } | null = null;
  let inFlight: Promise<T> | null = null;

  return {
    peek(): T | null {
      return mem?.data ?? fallback();
    },
    seed(data: T) {
      mem = { data, at: Date.now() };
    },
    get(loader: () => Promise<T>): Promise<T> {
      if (mem && Date.now() - mem.at < ttlMs) return Promise.resolve(mem.data);
      if (inFlight) return inFlight;
      inFlight = loader()
        .then((data) => {
          mem = { data, at: Date.now() };
          return data;
        })
        .finally(() => {
          inFlight = null;
        });
      return inFlight;
    },
  };
}

const offersCache = createResourceCache<ShopOffer[]>(META_TTL_MS, () =>
  readHomeFallback((p) => (Array.isArray(p.offers) ? (p.offers as ShopOffer[]) : undefined)),
);

const brandsCache = createResourceCache<Brand[]>(META_TTL_MS, () =>
  readHomeFallback((p) => (Array.isArray(p.brands) ? (p.brands as Brand[]) : undefined)),
);

export const getInitialOffers = (): ShopOffer[] => offersCache.peek() ?? [];
export const getCachedOffers = (): Promise<ShopOffer[]> =>
  offersCache.get(() => api.get('/shop/offers').then((r) => r.data.offers as ShopOffer[]));

export const getInitialBrands = (): Brand[] => brandsCache.peek() ?? [];
export const getCachedBrands = (): Promise<Brand[]> =>
  brandsCache.get(() => api.get('/shop/brands').then((r) => r.data.brands as Brand[]));

export function seedHomeMeta(offers: ShopOffer[], brands: Brand[]) {
  offersCache.seed(offers);
  brandsCache.seed(brands);
}

const storesCache = createResourceCache<ShopStore[]>(META_TTL_MS, () => null);
export const getInitialStores = (): ShopStore[] | null => storesCache.peek();
export const getCachedStores = (): Promise<ShopStore[]> =>
  storesCache.get(() => api.get('/shop/stores').then((r) => r.data.stores as ShopStore[]));

const listingCache = new Map<string, { data: ListingResult; at: number }>();

export function getListingCache(key: string): ListingResult | null {
  const hit = listingCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > LISTING_TTL_MS) {
    listingCache.delete(key);
    return null;
  }
  return hit.data;
}

export function setListingCache(key: string, data: ListingResult) {
  if (listingCache.size >= MAX_LISTING_ENTRIES) {
    const oldest = listingCache.keys().next().value;
    if (oldest !== undefined) listingCache.delete(oldest);
  }
  listingCache.set(key, { data, at: Date.now() });
}
