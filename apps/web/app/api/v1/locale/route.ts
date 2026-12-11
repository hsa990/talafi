import { NextResponse, type NextRequest } from 'next/server';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { assertSameOrigin, errorResponse, jsonBody } from '@/lib/server/api';
import { LOCALE_COOKIE } from '@/lib/i18n/core';
export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);
    const { locale } = await jsonBody(req, z.object({ locale: z.enum(['en', 'ar']) }));
    const res = NextResponse.json({ ok: true });
    res.cookies.set(LOCALE_COOKIE, locale, { path: '/', sameSite: 'lax', maxAge: 60 * 60 * 24 * 365 });
    return res;
  } catch (e) {
    return errorResponse(e, randomUUID());
  }
}
