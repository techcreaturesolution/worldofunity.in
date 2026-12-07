import mongoose, { type InferSchemaType } from 'mongoose';
import { ALL_PERMISSIONS } from './constants.js';

const roleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    description: { type: String, default: '' },
    permissions: [{ type: String, enum: ALL_PERMISSIONS }],
    /** Built-in roles can be edited but not deleted. */
    system: { type: Boolean, default: false },
  },
  { timestamps: true },
);
export type RoleAttrs = InferSchemaType<typeof roleSchema>;
export const Role = mongoose.model('Role', roleSchema);
