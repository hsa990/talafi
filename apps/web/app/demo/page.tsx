import { notFound } from 'next/navigation';
import { getI18n } from '@/lib/i18n/server';
import { BrandPanel } from '@/components/auth/brand-panel';
import { DemoPicker } from '@/components/auth/demo-picker';
import { LangToggle } from '@/components/auth/lang-toggle';

export const metadata = { title: 'Demo' };
export default async function DemoPage() {
  if (process.env.DEMO_MODE !== 'true') notFound();
  const { t } = await getI18n();
  return (
    <div className="min-h-dvh grid lg:grid-cols-[minmax(420px,5fr)_7fr]">
      <BrandPanel slogan="Predict. Prioritize. Prevent." sloganAlt="نتنبأ بالخلل، ونستبق أثره." promise={t('login.promise')} demoLabel={t('shell.demoLabel')} />
      <main className="relative flex items-center justify-center px-6 py-16">
        <div className="absolute top-4 end-4">
          <LangToggle />
        </div>
        <DemoPicker />
      </main>
    </div>
  );
}
