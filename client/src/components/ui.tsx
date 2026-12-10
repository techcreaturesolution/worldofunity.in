import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { label, STATUS_COLOURS } from '../lib/format';

export const AdminSubNavContext = createContext<{ to: string; label: string }[]>([]);
let lastTabRect: { groupKey: string; left: number; width: number } | null = null;

/** Capped staggered animationDelay helper for Level 3 cards/rows and Level 4 inner elements. */
export const staggerStyle = (index: number, baseMs = 180, stepMs = 65, maxMs = 520): CSSProperties => ({
  animationDelay: `${Math.min(index * stepMs, maxMs) + baseMs}ms`,
});

export function Spinner({ className = '' }: { className?: string }) {
  return <div className={`h-6 w-6 animate-spin rounded-full border-2 border-brand-600 border-t-transparent ${className}`} />;
}

export function Loading() {
  return (
    <div className="flex justify-center py-16">
      <Spinner />
    </div>
  );
}

export function Badge({ status, children }: { status?: string; children?: ReactNode }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_COLOURS[status || ''] || 'bg-slate-100 text-slate-700'}`}>{children ?? label(status)}</span>;
}

export function Alert({ kind = 'error', children }: { kind?: 'error' | 'success' | 'info' | 'warn'; children: ReactNode }) {
  const c = { error: 'border-red-200 bg-red-50 text-red-800', success: 'border-green-200 bg-green-50 text-green-800', info: 'border-blue-200 bg-blue-50 text-blue-800', warn: 'border-amber-200 bg-amber-50 text-amber-900' }[kind];
  return <div className={`rounded-lg border px-3 py-2 text-sm ${c}`}>{children}</div>;
}

export function Field({ label: text, children, hint, className = '' }: { label: string; children: ReactNode; hint?: string; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{text}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export function Modal({ title, open, onClose, children, wide }: { title: string; open: boolean; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-[2px] sm:items-center" onMouseDown={onClose}>
      <div className={`w-full rounded-2xl border border-slate-200 bg-white shadow-2xl ${wide ? 'max-w-4xl' : 'max-w-lg'} p-6`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
          <button type="button" className="flex h-8 w-8 items-center justify-center rounded-full text-xl leading-none text-slate-400 transition hover:bg-slate-100 hover:text-slate-700" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="py-12 text-center text-sm text-slate-500">{children}</div>;
}

export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-center gap-2 text-sm">
      <button className="btn-outline btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </button>
      <span>
        Page {page} of {pages}
      </span>
      <button className="btn-outline btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Next
      </button>
    </div>
  );
}

export function Stars({ value, count }: { value: number; count?: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-sm">
      <span className="text-amber-500">{'★'.repeat(Math.round(value))}{'☆'.repeat(5 - Math.round(value))}</span>
      {count !== undefined && <span className="text-slate-500">({count})</span>}
    </span>
  );
}

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  const subItems = useContext(AdminSubNavContext);
  const { pathname } = useLocation();
  const navRef = useRef<HTMLElement>(null);
  const groupKey = subItems.map((i) => i.to).join('|');
  const [bar, setBar] = useState<{ left: number; width: number }>(() =>
    lastTabRect && lastTabRect.groupKey === groupKey ? { left: lastTabRect.left, width: lastTabRect.width } : { left: 0, width: 0 },
  );

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav || !subItems.length) return;
    const measure = () => {
      const active = nav.querySelector<HTMLElement>('[data-active="true"]');
      if (!active) return;
      const next = { left: active.offsetLeft, width: active.offsetWidth };
      lastTabRect = { groupKey, ...next };
      setBar(next);
    };
    const raf = requestAnimationFrame(measure);
    window.addEventListener('resize', measure);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
    };
  }, [pathname, groupKey, subItems.length]);

  return (
    <div className="sticky top-[64px] z-20 -mx-4 mb-5 bg-[#FAF3EF]/95 px-4 pt-2 pb-1 backdrop-blur-md md:top-[72px] md:-mx-7 md:px-7">
      <div className="flex min-h-[40px] flex-wrap items-center justify-between gap-3">
        <h1 className="animate-fade-up text-2xl font-bold text-slate-900">{title}</h1>
        <div className="animate-fade-up flex flex-wrap gap-2" style={{ animationDelay: '80ms' }}>
          {children}
        </div>
      </div>
      {subItems.length > 0 && (
        <nav ref={navRef} className="relative mt-3 flex flex-wrap items-center gap-6 border-b border-[#E5D7CE]">
          {subItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/admin' || item.to === '/admin/pos'}
              className={({ isActive }) =>
                `pb-2.5 pt-1 text-sm font-semibold transition-colors duration-200 ${
                  isActive ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
                }`
              }
            >
              {({ isActive }) => <span data-active={isActive ? 'true' : undefined}>{item.label}</span>}
            </NavLink>
          ))}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 h-0.5 rounded-full bg-[#C6522C] transition-all duration-300 ease-out"
            style={{ left: bar.left, width: bar.width }}
          />
        </nav>
      )}
    </div>
  );
}

export function Stat({ label: text, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="card p-4">
      <div className="text-xs font-semibold uppercase text-slate-500">{text}</div>
      <div className="mt-1 text-2xl font-bold text-slate-900">{value}</div>
      {sub && <div className="mt-1 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

export function SuccessConfirmModal({
  open,
  title,
  message,
  buttonText = 'Continue',
  onConfirm,
}: {
  open: boolean;
  title: string;
  message?: string;
  buttonText?: string;
  onConfirm: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm">
      <div className="animate-pop-in w-full max-w-md overflow-hidden rounded-3xl border border-[#E5D7CE] bg-white shadow-2xl">
        <div className="bg-[#FAF3EF] px-8 pb-6 pt-9 text-center border-b border-[#E5D7CE]/70">
          <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-white ring-8 ring-[#C6522C]/15 shadow-sm">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#C6522C] text-white shadow-md">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="h-9 w-9">
                <path d="M5 13l4 4L19 7" className="animate-tick-draw" />
              </svg>
            </div>
          </div>
          <span className="mt-4 inline-block rounded-full border border-[#E5D7CE] bg-white px-3 py-0.5 text-[10px] font-bold uppercase tracking-widest text-[#C6522C]">
            World of Unity
          </span>
        </div>
        <div className="p-8 text-center">
          <h3 className="text-2xl font-extrabold tracking-tight text-slate-900">{title}</h3>
          {message && <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{message}</p>}
          <button
            type="button"
            onClick={onConfirm}
            className="mt-7 w-full rounded-xl bg-[#C6522C] px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#b04623]"
          >
            {buttonText}
          </button>
        </div>
      </div>
    </div>
  );
}
