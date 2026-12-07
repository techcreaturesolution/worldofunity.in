import { DEFAULT_ROLES } from '../src/models/constants.js';
import { Role } from '../src/models/Role.js';

/** Creates missing built-in roles; never overwrites edits made by admins. */
export async function ensureRoles() {
  for (const r of DEFAULT_ROLES) await Role.updateOne({ name: r.name }, { $setOnInsert: { ...r, system: true } }, { upsert: true });
  return Role.find().lean();
}
