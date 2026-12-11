import { NextResponse } from 'next/server';
import { route } from '@/lib/server/api';
import { invalid } from '@/lib/server/errors';
import { TEMPLATES } from '@/lib/server/services/imports';
import { toCsv } from '@/lib/domain/csv';

export const GET = route({}, async ({ req }) => {
  const kind = req.nextUrl.searchParams.get('kind') as keyof typeof TEMPLATES;
  const t = TEMPLATES[kind];
  if (!t) throw invalid('Unknown template');
  return new NextResponse(toCsv(t.columns, [t.example]), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="talafi-template-${kind.toLowerCase()}.csv"` } });
});
