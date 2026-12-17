import { createContext, type CSSProperties } from 'react';

export const AdminSubNavContext = createContext<{ to: string; label: string }[]>([]);

/** Capped staggered animationDelay helper for Level 3 cards/rows and Level 4 inner elements. */
export const staggerStyle = (index: number, baseMs = 180, stepMs = 65, maxMs = 520): CSSProperties => ({
  animationDelay: `${Math.min(index * stepMs, maxMs) + baseMs}ms`,
});
