import type { Role } from '@prisma/client';
/** Minimal identity passed into services (no cookies/Next APIs, so services run in seeds and tests). */
export interface Actor {
  tenantId: string;
  userId: string;
  role: Role;
  siteId: string | null;
  clientId: string | null;
  now: Date;
  correlationId: string;
}
