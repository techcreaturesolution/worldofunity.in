import axios, { isAxiosError } from 'axios';

const rawBase = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const baseURL = rawBase ? (rawBase.endsWith('/api') ? rawBase : `${rawBase}/api`) : '/api';

export const TOKEN_KEY = 'wou_token';
export const USER_CACHE_KEY = 'wou_user_cache';
export const api = axios.create({ baseURL });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401 && localStorage.getItem(TOKEN_KEY) && !err.config?.url?.startsWith('/auth/')) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_CACHE_KEY);
      if (!location.pathname.startsWith('/login')) location.href = `/login?next=${encodeURIComponent(location.pathname)}`;
    }
    return Promise.reject(err);
  },
);

interface ApiErrorBody {
  error?: string;
  details?: (string | { path?: (string | number)[]; message: string })[] | Record<string, unknown>;
}

export function errorMessage(err: unknown): string {
  const d: ApiErrorBody | Blob | undefined = isAxiosError(err) ? err.response?.data : undefined;
  if (d instanceof Blob) return 'Request failed';
  if (!d) return (err instanceof Error && err.message) || 'Something went wrong';
  if (Array.isArray(d.details) && d.details.length) {
    const items = d.details.map((x) => (typeof x === 'string' ? x : `${(x.path || []).join('.')} ${x.message}`.trim()));
    return `${d.error}: ${items.slice(0, 6).join('; ')}`;
  }
  return d.error || 'Something went wrong';
}

export async function downloadFile(path: string, filename: string): Promise<void> {
  const r = await api.get<Blob>(path, { responseType: 'blob' });
  const url = URL.createObjectURL(r.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
