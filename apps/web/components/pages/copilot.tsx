'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUp, BookOpenCheck, Sparkles, Wrench } from 'lucide-react';
import { useI18n } from '@/components/i18n';
import { Button, Chip, Ltr, Notice, PageHeader, Panel, inputCls } from '@/components/ui/primitives';
import { api, errText } from '@/lib/client-api';
import type { CopilotAnswer } from '@/lib/server/copilot';

interface Turn { id: number; q: string; a: CopilotAnswer | null; error: string | null }
const SUGGEST = ['suggest1', 'suggest2', 'suggest3', 'suggest4', 'suggest5'] as const;

export function CopilotPage({ claude }: { claude: boolean }) {
  const { t, locale } = useI18n();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);

  async function ask(question: string) {
    const text = question.trim();
    if (!text || busy) return;
    const id = ++seq.current;
    setTurns((p) => [...p, { id, q: text, a: null, error: null }]);
    setQ('');
    setBusy(true);
    try {
      const a = await api<CopilotAnswer>('/api/v1/copilot', { body: { question: text, locale } });
      setTurns((p) => p.map((x) => (x.id === id ? { ...x, a } : x)));
    } catch (e) {
      setTurns((p) => p.map((x) => (x.id === id ? { ...x, error: errText(t, e) } : x)));
    } finally {
      setBusy(false);
      requestAnimationFrame(() => endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }));
    }
  }

  return (
    <div className="mx-auto max-w-[64rem]">
      <PageHeader title={t('copilot.title')} scope={claude ? t('copilot.scopeClaude') : t('copilot.scopeEvidence')} />
      <Notice tone="info" icon={<BookOpenCheck className="size-4" aria-hidden />} title={t('copilot.rulesTitle')}>
        {t('copilot.rules')}
      </Notice>

      <Panel className="mt-4" bodyClass="p-0">
        <div className="min-h-[18rem] max-h-[56vh] overflow-auto p-5 flex flex-col gap-5" aria-live="polite">
          {turns.length === 0 && (
            <div>
              <p className="text-body text-ink-2">{t('copilot.empty')}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {SUGGEST.map((k) => (
                  <button key={k} type="button" onClick={() => ask(t(`copilot.${k}`))} className="press h-9 px-3 rounded-full border border-border-strong bg-surface hover:bg-surface-2 text-dense font-semibold">
                    {t(`copilot.${k}`)}
                  </button>
                ))}
              </div>
            </div>
          )}
          {turns.map((x) => (
            <div key={x.id} className="flex flex-col gap-2">
              <p className="self-end max-w-[85%] rounded-[12px] bg-primary text-white px-4 py-2.5 text-body">{x.q}</p>
              {x.a ? (
                <div className="max-w-[92%] rounded-[12px] border border-border bg-surface px-4 py-3 copilot-in">
                  <div className="flex items-center gap-2 mb-2">
                    <Chip tone={x.a.mode === 'claude' ? 'info' : 'neutral'}>
                      {x.a.mode === 'claude' ? <Sparkles className="size-3.5" aria-hidden /> : <Wrench className="size-3.5" aria-hidden />}
                      {x.a.mode === 'claude' ? t('copilot.modeClaude') : t('copilot.modeEvidence')}
                    </Chip>
                  </div>
                  {x.a.notice && <p className="mb-2 text-dense text-warning">{x.a.notice}</p>}
                  <p className="text-body whitespace-pre-line leading-relaxed">{x.a.answer}</p>
                  {x.a.toolsUsed.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-border flex flex-wrap items-center gap-2 text-dense">
                      <span className="text-ink-3">{t('copilot.sources')}</span>
                      {x.a.toolsUsed.flatMap((u) => u.citations).filter((c, i, a) => a.findIndex((y) => y.href === c.href) === i).map((c) => (
                        <Link key={c.href} href={c.href} className="text-accent-ink font-semibold underline underline-offset-2 decoration-accent/40 hover:decoration-accent">{c.label ? <Ltr>{c.label}</Ltr> : t(c.key ?? 'nav.copilot')}</Link>
                      ))}
                    </div>
                  )}
                </div>
              ) : x.error ? (
                <p className="text-dense text-danger">{x.error}</p>
              ) : (
                <div className="flex gap-1.5 px-2 py-3" aria-label={t('copilot.thinking')}>
                  {[0, 1, 2].map((i) => <span key={i} className="size-1.5 rounded-full bg-ink-3 animate-pulse" style={{ animationDelay: `${i * 150}ms` }} />)}
                </div>
              )}
            </div>
          ))}
          <div ref={endRef} />
        </div>
        <form
          className="border-t border-border p-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void ask(q);
          }}
        >
          <label htmlFor="copilot-q" className="sr-only">{t('copilot.placeholder')}</label>
          <input id="copilot-q" value={q} onChange={(e) => setQ(e.target.value)} maxLength={500} placeholder={t('copilot.placeholder')} className={`${inputCls} flex-1`} />
          <Button type="submit" loading={busy} disabled={!q.trim()} aria-label={t('copilot.send')}>
            <ArrowUp className="size-4" aria-hidden />
            {t('copilot.send')}
          </Button>
        </form>
      </Panel>
    </div>
  );
}
