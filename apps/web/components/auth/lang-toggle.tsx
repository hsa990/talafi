'use client';
import { useRouter } from 'next/navigation';
import { Languages } from 'lucide-react';
import { useI18n } from '@/components/i18n';
import { api } from '@/lib/client-api';
export function LangToggle() {
  const { t, locale } = useI18n();
  const router = useRouter();
  return (
    <button
      onClick={async () => {
        await api('/api/v1/locale', { body: { locale: locale === 'ar' ? 'en' : 'ar' } });
        router.refresh();
      }}
      className="press inline-flex items-center gap-1.5 h-10 px-3 rounded-control text-dense font-semibold text-ink-2 hover:bg-surface-2"
      aria-label={t('shell.switchLanguage')}
    >
      <Languages className="size-4" aria-hidden />
      <span lang={locale === 'ar' ? 'en' : 'ar'}>{locale === 'ar' ? 'English' : 'العربية'}</span>
    </button>
  );
}
