import { z } from 'zod';
import { MAX_IMPORT_BYTES } from './services/imports';
export const zImport = z.object({ kind: z.enum(['ERP_SNAPSHOT', 'WMS_SNAPSHOT', 'EVENTS', 'COUNTS', 'ORDERS', 'MONTHLY_METRICS']), fileName: z.string().trim().min(1).max(160), text: z.string().max(MAX_IMPORT_BYTES) });
export const zUuid = z.string().uuid();
export const zReason = z.string().trim().max(500);
