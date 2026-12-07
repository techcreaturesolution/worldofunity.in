import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDb } from '../src/config/db.js';
import { Role } from '../src/models/Role.js';
import { getSettings } from '../src/models/Settings.js';
import { User } from '../src/models/User.js';
import { ensureRoles } from './roles.js';

// Usage: ADMIN_NAME="Owner" ADMIN_EMAIL=owner@example.com ADMIN_PASSWORD=... npm run create:admin
const name = process.env.ADMIN_NAME || 'Store Owner';
const email = (process.env.ADMIN_EMAIL || '').toLowerCase();
const password = process.env.ADMIN_PASSWORD || '';
if (!email || password.length < 8) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD (min 8 characters)');
  process.exit(1);
}
await connectDb();
await ensureRoles();
await getSettings();
const role = await Role.findOne({ name: 'Administrator' });
const existing = await User.findOne({ email });
if (existing) {
  existing.set({ kind: 'staff', isOwner: true, role: role?._id, status: 'active', passwordHash: await bcrypt.hash(password, 10), passwordChangedAt: new Date() });
  await existing.save();
  console.log(`Updated ${email} as owner`);
} else {
  await User.create({ name, email, kind: 'staff', isOwner: true, role: role?._id, passwordHash: await bcrypt.hash(password, 10) });
  console.log(`Created owner ${email}`);
}
await mongoose.disconnect();
