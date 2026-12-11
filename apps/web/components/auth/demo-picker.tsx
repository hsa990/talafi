'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, ArrowLeft } from 'lucide-react';
import { useI18n } from '@/components/i18n';
import { Notice } from '@/components/ui/primitives';
import { api, ApiError } from '@/lib/client-api';

const PEOPLE: { role: string; key: string }[] = [
  { role: 'OPS_MANAGER', key: 'manager' },
  { role: 'INVENTORY_CONTROLLER', key: 'controller' },
  { role: 'SUPERVISOR', key: 'supervisor' },
  { role: 'FLOOR_OPERATOR', key: 'operator' },
  { role: 'FLOOR_OPERATOR', key: 'operator2' },
  { role: 'CLIENT_VIEWER', key: 'client' },
  { role: 'TENANT_ADMIN', key: 'admin' },
];
export function DemoPicker() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;
  return (
    <div className="w-full max-w-xl">
      <h1 className="text-page font-bold tracking-[-0.02em]">{t('demo.title')}</h1>
      <p className="mt-1 text-body text-ink-3 max-w-[60ch]">{t('demo.subtitle')}</p>
      {err && <div className="mt-4"><Notice tone="danger">{err}</Notice></div>}
      <ul className="mt-6 divide-y divide-border border border-border rounded-panel bg-surface overflow-hidden">
        {PEOPLE.map((p) => (
          <li key={p.key}>
            <button
              disabled={!!busy}
              onClick={async () => {
                setBusy(p.key);
                setErr(null);
                try {
                  const r = await api<{ home: string }>('/api/v1/auth/demo', { body: { role: p.role, userKey: p.key } });
                  router.push(r.home);
                  router.refresh();
                } catch (x) {
                  setErr(x instanceof ApiError ? x.message : t('common.networkError'));
                  setBusy(null);
                }
              }}
              className="group w-full flex items-center gap-4 px-4 py-3.5 text-start hover:bg-surface-2 disabled:opacity-60 transition-colors duration-150"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold text-ink">
                  {t(`demo.people.${p.key}.name`)} <span className="font-normal text-ink-3">· {t(`role.${p.role}`)}</span>
                </span>
                <span className="block mt-0.5 text-dense text-ink-2">{t(`demo.people.${p.key}.does`)}</span>
              </span>
              <Arrow className="size-4 text-ink-3 group-hover:text-accent-ink transition-transform duration-150 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-dense text-ink-3">{t('demo.isolation')}</p>
    </div>
  );
}
