import type { Metadata } from 'next';
import { getI18n } from '@/lib/i18n/server';
import { JudgesApp } from '@/components/judges/judges-app';

export const metadata: Metadata = { title: 'Judge evidence' };

/** Judge Evidence Mode: public, static answers built from repo documents and persisted synthetic runs. */
export default async function JudgesPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const [{ locale }, sp] = await Promise.all([getI18n(), searchParams]);
  return <JudgesApp initialLocale={locale} fromPresentation={sp.from === 'presentation'} />;
}
