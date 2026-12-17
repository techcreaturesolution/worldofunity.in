export const MOBILE_RE = /^[6-9]\d{9}$/;
export const PINCODE_RE = /^[1-9]\d{5}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const digitsOnly = (value: string, maxLen: number) => value.replace(/\D/g, '').slice(0, maxLen);

export function validatePassword(pw: string): string | null {
  if (pw.length < 8) return 'Password must have at least 8 characters';
  if (pw.length > 100) return 'Password must be at most 100 characters';
  return null;
}

export function validateRegister(input: { name: string; email: string; mobile: string; password: string }): string | null {
  const name = input.name.trim();
  if (name.length < 2 || name.length > 80) return 'Full name must be between 2 and 80 characters';
  if (!MOBILE_RE.test(input.mobile.trim())) return 'Enter a valid 10-digit Indian mobile number';
  if (!EMAIL_RE.test(input.email.trim())) return 'Enter a valid email address';
  return validatePassword(input.password);
}

export interface AddressFields {
  label?: string;
  name: string;
  phone: string;
  line1: string;
  line2?: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
}

export function validateAddress(a: AddressFields): string | null {
  const name = a.name.trim();
  if (name.length < 2 || name.length > 80) return 'Recipient name must be between 2 and 80 characters';
  if (!MOBILE_RE.test(a.phone.trim())) return 'Enter a valid 10-digit Indian mobile number';
  const line1 = a.line1.trim();
  if (line1.length < 3 || line1.length > 200) return 'Address line 1 must be between 3 and 200 characters';
  const city = a.city.trim();
  if (city.length < 2 || city.length > 80) return 'City must be between 2 and 80 characters';
  if (!a.state.trim()) return 'Select a state';
  if (!PINCODE_RE.test(a.pincode.trim())) return 'Enter a valid 6-digit pincode';
  return null;
}

export function cleanAddress<T extends AddressFields>(a: T): T {
  return {
    ...a,
    ...(a.label !== undefined ? { label: a.label.trim() || 'Home' } : {}),
    name: a.name.trim(),
    phone: a.phone.trim(),
    line1: a.line1.trim(),
    line2: (a.line2 || '').trim(),
    landmark: (a.landmark || '').trim(),
    city: a.city.trim(),
    state: a.state.trim(),
    pincode: a.pincode.trim(),
  };
}

/** Allows only http:// or https:// URLs (blocks javascript:, data:, etc.). */
export function safeHttpUrl(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.href;
  } catch {
    // ignore malformed URLs
  }
  return null;
}
