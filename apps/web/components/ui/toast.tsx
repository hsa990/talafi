'use client';
import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertTriangle, X } from 'lucide-react';
import { useI18n } from '@/components/i18n';
import { cx } from './primitives';

interface Toast { id: number; tone: 'success' | 'error'; title: string; detail?: string }
const Ctx = createContext<(t: Omit<Toast, 'id'>) => void>(() => {});
export const useToast = () => useContext(Ctx);

export function Toaster({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((x: Omit<Toast, 'id'>) => {
    const id = Date.now() + Math.random();
    setItems((s) => [...s.slice(-2), { ...x, id }]);
    setTimeout(() => setItems((s) => s.filter((i) => i.id !== id)), x.tone === 'error' ? 9000 : 5000);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="fixed bottom-4 end-4 z-[70] flex flex-col gap-2 w-[min(380px,calc(100vw-2rem))]" aria-live="polite">
        {items.map((i) => (
          <div key={i.id} role={i.tone === 'error' ? 'alert' : 'status'} className={cx('toast flex items-start gap-3 rounded-panel border bg-surface px-4 py-3 shadow-float', i.tone === 'error' ? 'border-danger/30' : 'border-success/30')}>
            {i.tone === 'error' ? <AlertTriangle className="mt-0.5 size-4 text-danger shrink-0" aria-hidden /> : <CheckCircle2 className="mt-0.5 size-4 text-success shrink-0" aria-hidden />}
            <div className="min-w-0 flex-1">
              <p className="text-body font-semibold text-ink">{i.title}</p>
              {i.detail && <p className="mt-0.5 text-dense text-ink-2 break-words">{i.detail}</p>}
            </div>
            <button onClick={() => setItems((s) => s.filter((x) => x.id !== i.id))} className="grid place-items-center size-6 rounded text-ink-3 hover:text-ink" aria-label={t('common.dismiss')}>
              <X className="size-4" aria-hidden />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
