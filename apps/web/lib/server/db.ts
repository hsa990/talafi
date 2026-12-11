import { PrismaClient } from '@prisma/client';

const g = globalThis as unknown as { __prisma?: PrismaClient };
export const db = g.__prisma ?? new PrismaClient({
  log: ['warn', 'error'],
  // On Netlify the database URL arrives as NETLIFY_DB_URL (Netlify Database) and wins; elsewhere DATABASE_URL.
  datasourceUrl: process.env.NETLIFY_DB_URL || process.env.DATABASE_URL,
});
if (process.env.NODE_ENV !== 'production') g.__prisma = db;
export type Tx = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0];
