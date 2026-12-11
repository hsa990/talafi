import { z } from 'zod';
import { route, jsonBody } from '@/lib/server/api';
import { AppError } from '@/lib/server/errors';
import { WALK_STEPS, runWalkStep, walkthroughState } from '@/lib/server/services/walkthrough';

export const dynamic = 'force-dynamic';
const ROLES = ['INVENTORY_CONTROLLER', 'SUPERVISOR', 'OPS_MANAGER'] as const;
const Body = z.object({ step: z.enum(WALK_STEPS) });

/** Presentation walkthrough on the synthetic demo tenant only (see services/walkthrough.ts). */
export const GET = route({ roles: [...ROLES] }, async ({ session }) => {
  if (!session.isDemo) throw new AppError('FORBIDDEN', 'Demo sessions only', 403);
  return walkthroughState(session.tenantId);
});
export const POST = route({ roles: [...ROLES], mutate: true, rate: [30, 60] }, async ({ session, req, requestId }) => {
  if (!session.isDemo) throw new AppError('FORBIDDEN', 'Demo sessions only', 403);
  const { step } = await jsonBody(req, Body);
  return runWalkStep(session.tenantId, step, requestId);
});
