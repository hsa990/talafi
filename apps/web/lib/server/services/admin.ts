/** Tenant administration: read model, site rule thresholds (audited), audit log. Admin never bypasses workflow safety. */
import { z } from 'zod';
import { db } from '../db';
import type { Actor } from '../actor';
import { audit } from '../audit';
import { forbidden, notFound } from '../errors';

const ADMIN_READ = new Set(['TENANT_ADMIN', 'OPS_MANAGER']);

export async function adminView(actor: Actor) {
  if (!ADMIN_READ.has(actor.role)) throw forbidden();
  const [members, sites, mappings, aliases, clients] = await Promise.all([
    db.membership.findMany({ where: { tenantId: actor.tenantId }, include: { user: { select: { id: true, name: true, nameAr: true, email: true, qualifications: true, isDemo: true } } }, orderBy: { role: 'asc' } }),
    db.site.findMany({ where: { tenantId: actor.tenantId }, orderBy: { code: 'asc' } }),
    db.inventoryStatusMapping.findMany({ where: { tenantId: actor.tenantId }, orderBy: [{ source: 'asc' }, { rawStatus: 'asc' }] }),
    db.skuAlias.groupBy({ by: ['source'], where: { tenantId: actor.tenantId }, _count: true }),
    db.client.findMany({ where: { tenantId: actor.tenantId }, select: { id: true, name: true } }),
  ]);
  const clientName = new Map(clients.map((c) => [c.id, c.name]));
  return {
    canEdit: actor.role === 'TENANT_ADMIN',
    members: members.map((m) => ({ id: m.id, role: m.role, client: m.clientId ? clientName.get(m.clientId) ?? null : null, user: m.user })),
    sites: sites.map((s) => ({ id: s.id, code: s.code, name: s.name, nameAr: s.nameAr, timezone: s.timezone, postingGraceMins: s.postingGraceMins, physicalStaleHours: s.physicalStaleHours, dispatchSlaHours: s.dispatchSlaHours, correctionBufferMins: s.correctionBufferMins })),
    mappings: mappings.map((m) => ({ id: m.id, source: m.source, rawStatus: m.rawStatus, status: m.status, netOfReservations: m.netOfReservations })),
    aliases: aliases.map((a) => ({ source: a.source, count: a._count })),
  };
}
export type AdminView = Awaited<ReturnType<typeof adminView>>;

export const zSiteRules = z.object({
  postingGraceMins: z.number().int().min(15).max(2880),
  physicalStaleHours: z.number().int().min(4).max(720),
  dispatchSlaHours: z.number().int().min(1).max(336),
  correctionBufferMins: z.number().int().min(0).max(1440),
  reason: z.string().trim().min(5).max(500),
});

/** Threshold change: TENANT_ADMIN only, reason required, audited with previous and next values. Takes effect at the next reconciliation. */
export async function updateSiteRules(actor: Actor, siteId: string, input: z.infer<typeof zSiteRules>) {
  if (actor.role !== 'TENANT_ADMIN') throw forbidden();
  return db.$transaction(async (tx) => {
    const site = await tx.site.findFirst({ where: { id: siteId, tenantId: actor.tenantId } });
    if (!site) throw notFound('Site');
    const { reason, ...next } = input;
    const prev = { postingGraceMins: site.postingGraceMins, physicalStaleHours: site.physicalStaleHours, dispatchSlaHours: site.dispatchSlaHours, correctionBufferMins: site.correctionBufferMins };
    await tx.site.update({ where: { id: site.id }, data: next });
    await audit(tx, actor, { entity: 'Site', entityId: site.id, action: 'RULES_UPDATED', prev, next, reason, correlationId: actor.correlationId });
    return { id: site.id, ...next };
  });
}

export const zAuditQuery = z.object({
  entity: z.string().max(60).optional(),
  action: z.string().max(60).optional(),
  before: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export async function auditLog(actor: Actor, q: z.infer<typeof zAuditQuery>) {
  if (!ADMIN_READ.has(actor.role)) throw forbidden();
  const rows = await db.auditEvent.findMany({
    where: { tenantId: actor.tenantId, ...(q.entity ? { entity: q.entity } : {}), ...(q.action ? { action: q.action } : {}), ...(q.before ? { createdAt: { lt: new Date(q.before) } } : {}) },
    orderBy: { createdAt: 'desc' },
    take: q.limit + 1,
  });
  const users = await db.user.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.actorId).filter(Boolean) as string[])] } }, select: { id: true, name: true, nameAr: true } });
  const name = new Map(users.map((u) => [u.id, u]));
  const [entities, actions] = await Promise.all([
    db.auditEvent.findMany({ where: { tenantId: actor.tenantId }, distinct: ['entity'], select: { entity: true } }),
    db.auditEvent.findMany({ where: { tenantId: actor.tenantId }, distinct: ['action'], select: { action: true } }),
  ]);
  const page = rows.slice(0, q.limit);
  return {
    rows: page.map((r) => ({ id: r.id, at: r.createdAt.toISOString(), actor: r.actorId ? name.get(r.actorId) ?? null : null, role: r.actorRole, entity: r.entity, entityId: r.entityId, action: r.action, prev: r.prev, next: r.next, reason: r.reason, correlationId: r.correlationId })),
    nextBefore: rows.length > q.limit ? page[page.length - 1]!.createdAt.toISOString() : null,
    entities: entities.map((e) => e.entity).sort(),
    actions: actions.map((a) => a.action).sort(),
  };
}
export type AuditLog = Awaited<ReturnType<typeof auditLog>>;
