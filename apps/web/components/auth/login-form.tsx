'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { useI18n } from '@/components/i18n';
import { Button, FieldError, inputCls, Label, Notice } from '@/components/ui/primitives';
import { api, ApiError } from '@/lib/client-api';

export function LoginForm({ demoEnabled }: { demoEnabled: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ home: string }>('/api/v1/auth/login', { body: { email: f.get('email'), password: f.get('password') } });
      router.push(r.home);
      router.refresh();
    } catch (x) {
      setErr(x instanceof ApiError ? (x.code === 'RATE_LIMITED' ? t('login.rateLimited') : x.code === 'INVALID_CREDENTIALS' ? t('login.invalid') : x.message) : t('common.networkError'));
      setBusy(false);
    }
  }
  return (
    <div className="w-full max-w-sm">
      <h1 className="text-page font-bold tracking-[-0.02em]">{t('login.title')}</h1>
      <p className="mt-1 text-body text-ink-3">{t('login.subtitle')}</p>
      <form onSubmit={submit} className="mt-8 flex flex-col gap-5" noValidate>
        {err && <Notice tone="danger">{err}</Notice>}
        <div>
          <Label htmlFor="email">{t('login.email')}</Label>
          <input id="email" name="email" type="email" autoComplete="username" required className={inputCls} aria-invalid={!!err || undefined} aria-describedby={err ? 'login-err' : undefined} />
        </div>
        <div>
          <Label htmlFor="password">{t('login.password')}</Label>
          <div className="relative">
            <input id="password" name="password" type={show ? 'text' : 'password'} autoComplete="current-password" required className={inputCls + ' pe-11'} aria-invalid={!!err || undefined} />
            <button type="button" onClick={() => setShow((s) => !s)} className="absolute inset-y-0 end-0 grid place-items-center w-11 text-ink-3 hover:text-ink" aria-label={show ? t('login.hide') : t('login.show')} aria-pressed={show}>
              {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            </button>
          </div>
          <FieldError id="login-err">{null}</FieldError>
        </div>
        <Button type="submit" variant="primary" size="lg" loading={busy}>
          {t('login.submit')}
        </Button>
      </form>
      {demoEnabled && (
        <div className="mt-10 pt-6 border-t border-border">
          <p className="text-body font-semibold text-ink">{t('login.demoTitle')}</p>
          <p className="mt-1 text-dense text-ink-3">{t('login.demoBody')}</p>
          <Link href="/demo" className="press mt-3 inline-flex items-center h-10 px-4 rounded-control border border-border-strong bg-surface text-body font-semibold hover:bg-surface-2">
            {t('login.demoCta')}
          </Link>
        </div>
      )}
    </div>
  );
}
