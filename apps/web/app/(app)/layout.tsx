import { Shell, type ShellInfo } from '@/components/shell/shell';
import { pageSession } from '@/lib/server/session-actor';
import { navFor } from '@/lib/nav';
import { db } from '@/lib/server/db';
import { latestBatches } from '@/lib/server/services/recon';
import { intelligenceStatus } from '@/lib/server/intelligence';
import { getI18n } from '@/lib/i18n/server';
import { fmtDateTime, fmtTime } from '@/lib/format';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { session } = await pageSession();
  const { locale } = await getI18n();
  const [site, batches, intel, shift] = await Promise.all([
    db.site.findFirst({ where: { tenantId: session.tenantId } }),
    latestBatches(session.tenantId),
    intelligenceStatus(),
    db.staffShift.findFirst({ where: { tenantId: session.tenantId, shiftStart: { lte: session.now }, shiftEnd: { gt: session.now } } }),
  ]);
  const age = (d: Date | null | undefined) => (d ? Math.round((session.now.getTime() - d.getTime()) / 3_600_000) : null);
  const info: ShellInfo = {
    userName: locale === 'ar' ? session.nameAr : session.name,
    role: session.role,
    site: site ? (locale === 'ar' ? site.nameAr : site.name) : '',
    shift: shift ? `${fmtTime(shift.shiftStart, locale)}–${fmtTime(shift.shiftEnd, locale)}` : '',
    isDemo: session.isDemo,
    freshness: {
      erp: fmtDateTime(batches.erp?.cutoffAt, locale),
      wms: fmtDateTime(batches.wms?.cutoffAt, locale),
      erpAgeH: age(batches.erp?.cutoffAt),
      wmsAgeH: age(batches.wms?.cutoffAt),
      staleHours: 24,
    },
    intel: intel.status,
    nowLabel: fmtDateTime(session.now, locale) ?? '',
  };
  return (
    <Shell items={navFor(session.role)} info={info}>
      {children}
    </Shell>
  );
}
