import { useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, CornerDownLeft, Cpu, Info, Lightbulb, Sparkles, X, XCircle } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { useRouter } from '../../store/Router';
import { useCommandCenter } from '../../store/CommandCenter';
import { useUI } from '../../store/UI';
import { generateInsights, type Insight } from '../../lib/insights';
import { cn, timeAgo } from '../../lib/utils';
import { Badge } from '../ui/primitives';
import { Waveform } from './VoiceOrb';

const PAGE_SUGGESTIONS: Record<string, string[]> = {
  '': ['Create a project called Nexus', 'Show high-risk transactions', 'Generate an activity report'],
  projects: ['Show active projects', 'Create a project called Nexus with high priority', 'Generate a project report'],
  analytics: ['Show analytics for the last seven days', 'Show workflow analytics for the last 30 days', 'Generate an activity report'],
  workflows: ['Create a workflow that validates incoming data and routes invalid records for review', 'Create a workflow that flags high risk transactions and alerts the risk team', 'Generate a workflow report'],
  data: ['Analyze the uploaded dataset', 'Show high-risk transactions', 'Generate a data quality report'],
  reports: ['Generate an executive report', 'Generate a risk report', 'Generate an activity report for the last 7 days'],
  settings: ['Help me', 'Go to dashboard'],
  help: ['Go to dashboard', 'Create a project called Nexus'],
  search: ['Show projects', 'Go to workflows'],
};

const INSIGHT_SCOPE: Record<string, (i: Insight) => boolean> = {
  projects: (i) => /project|stale|no-projects/.test(i.id),
  workflows: (i) => i.id.startsWith('wf'),
  data: (i) => /risk|data/.test(i.id),
  analytics: (i) => /activity|wf-rate|risk/.test(i.id),
};

const TONE_ICON = { info: Info, ok: CheckCircle2, warn: AlertTriangle, danger: XCircle };
const TONE_COLOR = { info: 'text-info', ok: 'text-ok', warn: 'text-warn', danger: 'text-danger' };

function CoreStatus() {
  const { voice, processing } = useCommandCenter();
  const listening = voice.state === 'listening' || voice.state === 'requesting';
  const status = processing || voice.state === 'processing' ? 'Processing' : listening ? 'Listening' : voice.state === 'error' ? 'Attention' : 'Ready';
  const dot = status === 'Ready' ? 'bg-ok' : status === 'Attention' ? 'bg-warn' : 'bg-accent';
  return (
    <div className="relative overflow-hidden rounded-xl border border-line bg-surface-2 p-4">
      <div className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-accent/10 blur-2xl" aria-hidden />
      <div className="relative flex items-center gap-3">
        <div className="relative grid size-10 place-items-center rounded-full border border-accent/30 bg-accent/10">
          {(listening || processing) && <span className="animate-pulse-ring absolute inset-0 rounded-full bg-accent/30" aria-hidden />}
          <Cpu className="size-[18px] text-accent" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">AI Core</p>
          <p className="flex items-center gap-1.5 text-xs text-muted" aria-live="polite">
            <span className={cn('size-1.5 rounded-full', dot)} aria-hidden />
            {status}
          </p>
        </div>
        <Waveform active={listening} />
      </div>
      <div className="relative mt-3 flex flex-wrap gap-1.5">
        <Badge tone={voice.supported ? (voice.enabled ? 'ok' : 'neutral') : 'warn'}>
          {voice.supported ? (voice.enabled ? 'Voice available' : 'Voice off') : 'Voice unsupported — type instead'}
        </Badge>
        <Badge tone="neutral">Local rules engine · no API keys</Badge>
      </div>
    </div>
  );
}

export function AIPanelBody({ onClose }: { onClose?: () => void }) {
  const store = useStore();
  const { segments } = useRouter();
  const { run, lastResult } = useCommandCenter();
  const page = segments[0] ?? '';
  const insights = useMemo(() => {
    const all = generateInsights(store);
    const scope = INSIGHT_SCOPE[page];
    const scoped = scope ? all.filter(scope) : all;
    return (scoped.length ? scoped : all).slice(0, 3);
  }, [store, page]);
  const suggestions = PAGE_SUGGESTIONS[page] ?? PAGE_SUGGESTIONS[''];
  const recent = store.commands.slice(0, 5);

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-accent" aria-hidden />
          <h2 className="text-sm font-semibold">AI Core</h2>
        </div>
        {onClose && (
          <button onClick={onClose} className="rounded-lg p-1.5 text-faint hover:bg-white/5 hover:text-fg" aria-label="Close AI Core panel">
            <X className="size-4" />
          </button>
        )}
      </div>
      <div className="flex-1 space-y-6 overflow-y-auto p-4">
        <CoreStatus />

        {lastResult && (
          <section aria-label="Last response">
            <p className="eyebrow mb-2">Last response</p>
            <div className={cn('rounded-xl border p-3 text-sm', lastResult.ok ? 'border-line bg-surface-2' : 'border-warn/25 bg-warn/[0.04]')}>
              <p className="mb-1 truncate font-mono text-[11px] text-faint">› {lastResult.input}</p>
              <p className="leading-relaxed text-muted">{lastResult.message}</p>
            </div>
          </section>
        )}

        <section aria-labelledby="ai-suggested">
          <p id="ai-suggested" className="eyebrow mb-2">
            Suggested actions
          </p>
          <ul className="space-y-1.5">
            {suggestions.map((s) => (
              <li key={s}>
                <button
                  onClick={() => void run(s)}
                  className="group flex w-full items-start gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-left text-[13px] text-muted transition hover:border-accent/30 hover:text-fg"
                >
                  <CornerDownLeft className="mt-0.5 size-3.5 shrink-0 text-faint group-hover:text-accent" aria-hidden />
                  <span>{s}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="ai-insights">
          <p id="ai-insights" className="eyebrow mb-2">
            Contextual insights
          </p>
          <ul className="space-y-2">
            {insights.map((i) => {
              const Icon = TONE_ICON[i.tone];
              return (
                <li key={i.id} className="rounded-xl border border-line bg-surface p-3">
                  <div className="flex gap-2.5">
                    <Icon className={cn('mt-0.5 size-4 shrink-0', TONE_COLOR[i.tone])} aria-hidden />
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium leading-snug text-fg">{i.title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-muted">{i.detail}</p>
                      {i.command && (
                        <button onClick={() => void run(i.command!)} className="mt-2 text-xs font-medium text-accent hover:underline">
                          {i.command} →
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 flex items-center gap-1 text-[11px] text-faint">
            <Lightbulb className="size-3" aria-hidden /> Derived from your workspace data with deterministic rules.
          </p>
        </section>

        <section aria-labelledby="ai-recent">
          <p id="ai-recent" className="eyebrow mb-2">
            Recent commands
          </p>
          {recent.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line px-3 py-4 text-center text-xs text-faint">No commands yet. Try the command bar below.</p>
          ) : (
            <ul className="space-y-1">
              {recent.map((c) => (
                <li key={c.id}>
                  <button
                    onClick={() => void run(c.input)}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] hover:bg-white/[0.03]"
                    title={`Run again: ${c.input}`}
                  >
                    {c.success ? <CheckCircle2 className="size-3.5 shrink-0 text-ok" aria-label="Succeeded" /> : <XCircle className="size-3.5 shrink-0 text-danger" aria-label="Not completed" />}
                    <span className="flex-1 truncate text-muted">{c.input}</span>
                    <span className="shrink-0 text-[11px] text-faint">{timeAgo(c.timestamp)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

export function AIPanel() {
  const { isWide, aiOpen, closeAI } = useUI();
  if (isWide)
    return aiOpen ? (
      <aside className="w-[320px] shrink-0 border-l border-line bg-surface/60" aria-label="AI Core panel">
        <AIPanelBody />
      </aside>
    ) : null;
  return (
    <AnimatePresence>
      {aiOpen && (
        <div className="fixed inset-0 z-[65]">
          <motion.div className="absolute inset-0 bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={closeAI} />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="AI Core panel"
            initial={{ x: 340 }}
            animate={{ x: 0 }}
            exit={{ x: 340 }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            className="absolute inset-y-0 right-0 w-[min(340px,92vw)] border-l border-line bg-surface"
          >
            <AIPanelBody onClose={closeAI} />
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
