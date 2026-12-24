import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../config/env.js';
import { clearAuthCookie, optionalAuth, permissionsOf, requireAuth, setAuthCookie, signToken } from '../middleware/auth.js';
import { getSettings } from '../models/Settings.js';
import { publicUser, User } from '../models/User.js';
import { sendMail } from '../services/mail.js';
import { HttpError } from '../utils/httpError.js';

const r = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: env.nodeEnv === 'test' ? 10000 : 30, standardHeaders: true, legacyHeaders: false });

const mobile = z.string().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit Indian mobile number');
const password = z.string().min(8, 'Password must have at least 8 characters').max(100);

r.post('/register', limiter, async (req, res) => {
  const body = z.object({ name: z.string().trim().min(2).max(80), email: z.email().toLowerCase(), mobile, password }).parse(req.body);
  if (await User.exists({ $or: [{ email: body.email }, { mobile: body.mobile }] })) throw new HttpError(409, 'An account with this email or mobile already exists');
  const user = await User.create({ name: body.name, email: body.email, mobile: body.mobile, passwordHash: await bcrypt.hash(body.password, 10), kind: 'customer' });
  const s = await getSettings();
  await sendMail(
    user.email,
    `Welcome to ${s.storeName}!`,
    `Hi ${user.name},\n\nWelcome to ${s.storeName}! Your account has been created successfully.\n\nYou can now browse our latest collection, save your favourite items to your wishlist, and track orders easily.\n\nStart shopping: ${env.publicUrl}\n\nThank you for joining us!`,
  );
  const token = signToken(user);
  setAuthCookie(res, token, req);
  res.status(201).json({ ...(env.nodeEnv === 'test' ? { token } : {}), user: publicUser(user) });
});

r.post('/login', limiter, async (req, res) => {
  const body = z.object({ login: z.string().trim().min(3), password: z.string().min(1) }).parse(req.body);
  const login = body.login.toLowerCase();
  const user = await User.findOne(login.includes('@') ? { email: login } : { mobile: login }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) throw new HttpError(401, 'Incorrect email/mobile or password');
  if (user.status !== 'active') throw new HttpError(403, 'This account is disabled');
  user.lastLoginAt = new Date();
  await user.save();
  const token = signToken(user);
  setAuthCookie(res, token, req);
  res.json({ ...(env.nodeEnv === 'test' ? { token } : {}), user: publicUser(user, await permissionsOf(user)) });
});

r.post('/logout', (req, res) => {
  clearAuthCookie(res, req);
  res.json({ ok: true });
});

r.get('/me', optionalAuth, async (req, res) => {
  res.json({ user: req.user ? publicUser(req.user, req.perms) : null });
});

r.post('/forgot-password', limiter, async (req, res) => {
  const { email } = z.object({ email: z.email().toLowerCase() }).parse(req.body);
  const user = await User.findOne({ email });
  let devToken: string | undefined;
  if (user) {
    const token = crypto.randomBytes(24).toString('hex');
    await User.updateOne({ _id: user._id }, { resetTokenHash: crypto.createHash('sha256').update(token).digest('hex'), resetTokenExpires: new Date(Date.now() + 30 * 60 * 1000) });
    const s = await getSettings();
    await sendMail(email, `${s.storeName}: reset your password`, `Reset your password within 30 minutes: ${env.publicUrl}/reset-password?token=${token}`);
    if (env.demoMode && !env.smtp.host) devToken = token;
  }
  res.json({ ok: true, message: 'If the email is registered, a reset link has been sent.', devToken });
});

r.post('/reset-password', limiter, async (req, res) => {
  const body = z.object({ token: z.string().min(10), password }).parse(req.body);
  const hash = crypto.createHash('sha256').update(body.token).digest('hex');
  const user = await User.findOne({ resetTokenHash: hash, resetTokenExpires: { $gt: new Date() } });
  if (!user) throw new HttpError(400, 'This reset link is invalid or has expired');
  user.passwordHash = await bcrypt.hash(body.password, 10);
  user.passwordChangedAt = new Date();
  user.set({ resetTokenHash: undefined, resetTokenExpires: undefined });
  await user.save();
  clearAuthCookie(res, req);
  res.json({ ok: true });
});

r.post('/change-password', requireAuth, async (req, res) => {
  const body = z.object({ currentPassword: z.string().min(1), newPassword: password }).parse(req.body);
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!user || !(await bcrypt.compare(body.currentPassword, user.passwordHash))) throw new HttpError(400, 'Current password is incorrect');
  user.passwordHash = await bcrypt.hash(body.newPassword, 10);
  user.passwordChangedAt = new Date();
  await user.save();
  const token = signToken(user);
  setAuthCookie(res, token, req);
  res.json({ ok: true, ...(env.nodeEnv === 'test' ? { token } : {}) });
});

export default r;
