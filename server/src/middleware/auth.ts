import type { CookieOptions, NextFunction, Request, Response } from 'express';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ALL_PERMISSIONS, type Permission } from '../models/constants.js';
import { Role } from '../models/Role.js';
import { User, type UserDoc } from '../models/User.js';
import { cached } from '../utils/cache.js';
import { HttpError } from '../utils/httpError.js';

export const AUTH_COOKIE = 'wou_token';

const UNIT_MS: Record<string, number> = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
function expiresInMs(): number {
  const v = env.jwtExpiresIn;
  if (typeof v === 'number') return v * 1000;
  const m = /^(\d+)([smhd])$/.exec(String(v));
  return m ? Number(m[1]) * UNIT_MS[m[2]] : 7 * 86_400_000;
}

function isCrossSiteRequest(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return false;
  try {
    return new URL(origin).hostname !== req.hostname;
  } catch {
    return false;
  }
}

function cookieOptions(req: Request): CookieOptions {
  const prod = env.nodeEnv === 'production';
  const crossSite = prod && isCrossSiteRequest(req);
  return {
    httpOnly: true,
    secure: prod,
    sameSite: crossSite ? 'none' : 'lax',
    path: '/',
  };
}

export function setAuthCookie(res: Response, token: string, req: Request): void {
  res.cookie(AUTH_COOKIE, token, { ...cookieOptions(req), maxAge: expiresInMs() });
}

export function clearAuthCookie(res: Response, req: Request): void {
  res.clearCookie(AUTH_COOKIE, cookieOptions(req));
}

function readCookie(req: Request, name: string): string | null {
  const raw = req.headers.cookie;
  if (!raw) return null;
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k !== name) continue;
    const v = part.slice(idx + 1).trim();
    try {
      return decodeURIComponent(v);
    } catch {
      return v;
    }
  }
  return null;
}

const passwordVersion = (user: Pick<UserDoc, 'passwordChangedAt'>): number => user.passwordChangedAt?.getTime() || 0;

export function signToken(user: UserDoc): string {
  return jwt.sign({ sub: String(user._id), kind: user.kind, pwv: passwordVersion(user) }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

export async function permissionsOf(user: UserDoc): Promise<Permission[]> {
  if (user.kind !== 'staff') return [];
  if (user.isOwner) return ALL_PERMISSIONS;
  if (!user.role) return [];
  return cached(`auth:role:${String(user.role)}`, 120_000, async () => {
    const role = await Role.findById(user.role, 'permissions').lean();
    return (role?.permissions || []) as Permission[];
  });
}

async function resolve(req: Request): Promise<UserDoc | null> {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : readCookie(req, AUTH_COOKIE);
  if (!token) return null;
  let payload: JwtPayload & { pwv?: number };
  try {
    payload = jwt.verify(token, env.jwtSecret) as JwtPayload & { pwv?: number };
  } catch {
    throw new HttpError(401, 'Invalid or expired session');
  }
  const user = await User.findById(payload.sub);
  if (!user || user.status !== 'active') throw new HttpError(401, 'Account not found or disabled');
  if ((payload.pwv || 0) !== passwordVersion(user)) throw new HttpError(401, 'Password changed; please sign in again');
  return user;
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const user = await resolve(req);
  if (!user) throw new HttpError(401, 'Authentication required');
  req.user = user;
  req.perms = await permissionsOf(user);
  next();
}

/** Attaches the user when a valid token is sent; anonymous otherwise. */
export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const user = await resolve(req).catch(() => null);
  if (user) {
    req.user = user;
    req.perms = await permissionsOf(user);
  }
  next();
}

export function requireCustomer(req: Request, _res: Response, next: NextFunction) {
  if (req.user?.kind !== 'customer') throw new HttpError(403, 'Customer account required');
  next();
}

export function requireStaff(req: Request, _res: Response, next: NextFunction) {
  if (req.user?.kind !== 'staff') throw new HttpError(403, 'Staff account required');
  next();
}

export function requirePerm(...perms: Permission[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (req.user?.kind !== 'staff' || !perms.some((p) => req.perms.includes(p))) throw new HttpError(403, 'Your role does not allow this action');
    next();
  };
}

/** Staff restricted to some locations may only act on those. */
export function canUseLocation(req: Request, locationId: unknown): boolean {
  if (req.user.isOwner) return true;
  const allowed = (req.user.locations || []).map(String);
  return allowed.length === 0 || allowed.includes(String(locationId));
}
