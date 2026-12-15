import type { Request } from 'express';
import type { Db } from '../db/client';
import { auditLog } from '../db/schema';

export async function audit(
  db: Db,
  req: Request,
  action: string,
  entity: string,
  entityId: string | null,
  details?: Record<string, unknown>,
) {
  await db.insert(auditLog).values({ actorId: req.user?.id ?? null, action, entity, entityId, details });
}
