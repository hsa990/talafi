'use client';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useI18n } from '@/components/i18n';
import { cx } from './primitives';

export function Drawer({ open, onOpenChange, title, description, children, footer, width = 'w-[min(640px,100vw)]' }: { open: boolean; onOpenChange: (v: boolean) => void; title: React.ReactNode; description?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; width?: string }) {
  const { t } = useI18n();
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay fixed inset-0 z-40 bg-ink/25" />
        <Dialog.Content data-side="end" className={cx('drawer fixed z-50 inset-y-0 end-0 flex flex-col bg-surface shadow-float border-s border-border', width)} aria-describedby={description ? undefined : undefined}>
          <header className="flex items-start justify-between gap-4 px-5 py-4 border-b border-border">
            <div className="min-w-0">
              <Dialog.Title className="text-panel font-semibold text-ink">{title}</Dialog.Title>
              {description ? <Dialog.Description className="mt-0.5 text-dense text-ink-3">{description}</Dialog.Description> : <Dialog.Description className="sr-only">{typeof title === 'string' ? title : ''}</Dialog.Description>}
            </div>
            <Dialog.Close className="press grid place-items-center size-9 -me-2 rounded-control text-ink-3 hover:bg-surface-2 hover:text-ink" aria-label={t('common.close')}>
              <X className="size-5" aria-hidden />
            </Dialog.Close>
          </header>
          <div className="flex-1 overflow-y-auto px-5 py-5 scroll-quiet">{children}</div>
          {footer && <footer className="flex flex-wrap items-center justify-end gap-2 px-5 py-3 border-t border-border bg-surface-2/60">{footer}</footer>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
