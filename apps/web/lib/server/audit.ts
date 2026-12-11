import type { Prisma } from '@prisma/client';
import type { Tx } from './db';
import type { SessionCtx } from './auth';

export async function audit(
  tx: Tx,
  s: Pick<SessionCtx, 'tenantId' | 'userId' | 'role'> | { tenantId: string; userId: null; role: null },
  e: { entity: string; entityId: string; action: string; prev?: unknown; next?: unknown; reason?: string | null; correlationId: string },
) {
  await tx.auditEvent.create({
    data: {
      tenantId: s.tenantId,
      actorId: s.userId,
      actorRole: s.role,
      entity: e.entity,
      entityId: e.entityId,
      action: e.action,
      prev: (e.prev ?? undefined) as Prisma.InputJsonValue | undefined,
      next: (e.next ?? undefined) as Prisma.InputJsonValue | undefined,
      reason: e.reason ?? null,
      correlationId: e.correlationId,
    },
  });
}
