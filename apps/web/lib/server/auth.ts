import 'server-only';
import { cookies } from 'next/headers';
import { createHash, randomBytes } from 'node:crypto';
import { hash, verify } from '@node-rs/argon2';
import type { Role } from '@prisma/client';
import { db } from './db';
import { AppError } from './errors';
import { businessNow } from './clock';

export const SESSION_COOKIE = 'talafi_session';
const SESSION_HOURS = 12;

export interface SessionCtx {
  sessionId: string;
  userId: string;
  name: string;
  nameAr: string;
  email: string;
  role: Role;
  membershipId: string;
  tenantId: string;
  tenantName: string;
  siteId: string | null;
  clientId: string | null;
  isDemo: boolean;
  qualifications: string[];
  now: Date; // business clock (frozen for the demo tenant)
}

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

export async function hashPassword(pw: string) {
  // Argon2id (library default algorithm) with OWASP-recommended minimums.
  return hash(pw, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
}
export async function verifyPassword(stored: string, pw: string) {
  try {
    return await verify(stored, pw);
  } catch {
    return false;
  }
}

export async function createSession(userId: string, membershipId: string, isDemo: boolean) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 3600_000);
  await db.session.create({ data: { id: sha(token), userId, membershipId, expiresAt, isDemo } });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    // Secure in production. COOKIE_SECURE=false only for a local production run over plain http://localhost.
    secure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { id: sha(token) } });
  jar.delete(SESSION_COOKIE);
}

export async function getSession(): Promise<SessionCtx | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const s = await db.session.findUnique({ where: { id: sha(token) }, include: { user: true } });
  if (!s || s.expiresAt < new Date()) return null;
  const m = await db.membership.findUnique({ where: { id: s.membershipId }, include: { tenant: true } });
  if (!m || m.userId !== s.userId) return null;
  return {
    sessionId: s.id,
    userId: s.userId,
    name: s.user.name,
    nameAr: s.user.nameAr,
    email: s.user.email,
    role: m.role,
    membershipId: m.id,
    tenantId: m.tenantId,
    tenantName: m.tenant.name,
    siteId: m.siteId,
    clientId: m.clientId,
    isDemo: s.isDemo,
    qualifications: s.user.qualifications,
    now: businessNow(m.tenant),
  };
}

export async function requireSession(roles?: Role[]): Promise<SessionCtx> {
  const s = await getSession();
  if (!s) throw new AppError('UNAUTHENTICATED', 'Sign in to continue', 401);
  if (roles && !roles.includes(s.role)) throw new AppError('FORBIDDEN', 'Your role cannot perform this action', 403);
  return s;
}

/**
 * Login rate limit over 15 minutes: 8 failed attempts per email+client, and 20 per email from anywhere,
 * so rotating a spoofable client address cannot reset the count. Keys are stored, never passwords.
 */
export async function checkLoginRate(email: string, client: string) {
  const since = new Date(Date.now() - 15 * 60_000);
  const [pair, any] = await Promise.all([
    db.loginAttempt.count({ where: { key: `${email}|${client}`, createdAt: { gte: since } } }),
    db.loginAttempt.count({ where: { key: { startsWith: `${email}|` }, createdAt: { gte: since } } }),
  ]);
  if (pair >= 8 || any >= 20) throw new AppError('RATE_LIMITED', 'Too many attempts. Wait 15 minutes and try again.', 429);
}

/** A real Argon2id hash of a random secret, so unknown emails cost the same verify time as known ones. */
let dummyHash: Promise<string> | null = null;
export function timingDummyHash() {
  dummyHash ??= hashPassword(randomBytes(24).toString('base64url'));
  return dummyHash;
}
export async function recordFailedLogin(key: string) {
  await db.loginAttempt.create({ data: { key } });
}
