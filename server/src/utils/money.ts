export const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

/** Splits a GST-inclusive amount into taxable value and tax. */
export function splitGst(inclusive: number, rate: number): { taxable: number; tax: number } {
  const taxable = round2(inclusive / (1 + rate / 100));
  return { taxable, tax: round2(inclusive - taxable) };
}

export const slugify = (s: string): string =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item';

export const escapeRegex = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function istDayRange(from?: string, to?: string): { start: Date; end: Date } {
  const today = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
  const start = new Date(`${from || to || today}T00:00:00+05:30`);
  const end = new Date(`${to || from || today}T23:59:59.999+05:30`);
  return { start, end };
}
