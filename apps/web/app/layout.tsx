import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/manrope/wght.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-400.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-500.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-600.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-700.css';
import './globals.css';
import { getI18n, DICTS } from '@/lib/i18n/server';
import { dirOf } from '@/lib/i18n/core';
import { I18nProvider } from '@/components/i18n';
import { Toaster } from '@/components/ui/toast';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: { default: 'TALAFI | تلافي', template: '%s · TALAFI' }, description: t('meta.description'), robots: { index: false, follow: false } };
}
export const viewport: Viewport = { themeColor: '#102D2B', width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, dict } = await getI18n();
  return (
    <html lang={locale} dir={dirOf(locale)}>
      <body>
        <I18nProvider locale={locale} dict={dict} fallback={DICTS.en}>
          <Toaster>{children}</Toaster>
        </I18nProvider>
      </body>
    </html>
  );
}
