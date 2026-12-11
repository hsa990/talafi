import { NextResponse, type NextRequest } from 'next/server';
import { randomUUID } from 'node:crypto';
import { assertSameOrigin, errorResponse } from '@/lib/server/api';
import { destroySession } from '@/lib/server/auth';
export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);
    await destroySession();
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e, randomUUID());
  }
}
