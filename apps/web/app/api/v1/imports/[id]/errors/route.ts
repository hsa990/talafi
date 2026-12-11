import { NextResponse } from 'next/server';
import { route } from '@/lib/server/api';
import { db } from '@/lib/server/db';
import { notFound } from '@/lib/server/errors';
import { toCsv } from '@/lib/domain/csv';

export const GET = route({ roles: ['INVENTORY_CONTROLLER', 'SUPERVISOR', 'OPS_MANAGER'] }, async ({ session }, params) => {
  const b = await db.importBatch.findFirst({ where: { id: params.id, tenantId: session.tenantId }, include: { errors: { orderBy: { rowNumber: 'asc' } } } });
  if (!b) throw notFound('Import');
  const csv = toCsv(['row', 'field', 'code', 'message', 'raw'], b.errors.map((e) => [e.rowNumber, e.field ?? '', e.code, e.message, JSON.stringify(e.raw)]));
  return new NextResponse(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="rejected-rows-${b.id.slice(0, 8)}.csv"` } });
});
