import type { Metadata } from 'next';
import { getI18n } from '@/lib/i18n/server';
import { presentationData } from '@/lib/server/services/presentation-data';
import { PresentationApp } from '@/components/presentation/engine';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Presentation' };

/**
 * Presentation Mode. Public because every figure on it is synthetic and persisted (saved simulation run,
 * model registry, demo tenant); Scene 04 signs into the demo tenant only when it runs live.
 */
export default async function PresentationPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const [{ locale }, data, sp] = await Promise.all([getI18n(), presentationData(), searchParams]);
  return <PresentationApp data={data} initialLocale={locale} view={sp.view === 'presenter' ? 'presenter' : 'audience'} />;
}
