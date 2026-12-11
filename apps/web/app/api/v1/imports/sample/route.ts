import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { route } from '@/lib/server/api';
import { forbidden, invalid } from '@/lib/server/errors';

/** Synthetic sample exports (demo tenant only, fixed allowlist — no path input reaches the filesystem). */
const SAMPLES = ['erp_snapshot_2026-12-10.csv', 'wms_snapshot_2026-12-10.csv', 'events_2026-12-10.csv', 'counts_history.csv', 'orders_2026-12-11.csv', 'monthly_metrics.csv', 'events_2026-12-11.csv', 'erp_snapshot_2026-12-11.csv', 'wms_snapshot_2026-12-11.csv', 'orders_urgent_2026-12-11.csv'] as const;
const DIR = path.resolve(process.cwd(), '..', '..', 'fixtures', 'demo');

export const GET = route({ roles: ['INVENTORY_CONTROLLER', 'SUPERVISOR', 'OPS_MANAGER'] }, async ({ session, req }) => {
  if (!session.isDemo) throw forbidden('Sample files are available in the synthetic demo only');
  const name = req.nextUrl.searchParams.get('file') ?? '';
  const idx = (SAMPLES as readonly string[]).indexOf(name);
  if (idx < 0) throw invalid('Unknown sample');
  const text = fs.readFileSync(path.join(DIR, SAMPLES[idx]!), 'utf8');
  return new NextResponse(text, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${SAMPLES[idx]}"` } });
});
