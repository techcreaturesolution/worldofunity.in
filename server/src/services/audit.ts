import type { Request } from 'express';
import { AuditLog } from '../models/AuditLog.js';

export async function audit(req: Request, action: string, entity: string, entityId: unknown, summary = '', changes?: unknown) {
  await AuditLog.create({
    actor: req.user?._id,
    actorName: req.user?.name,
    actorRole: req.user?.isOwner ? 'Owner' : req.user?.kind,
    action,
    entity,
    entityId: entityId ? String(entityId) : undefined,
    summary,
    changes,
    ip: req.ip,
  });
}
