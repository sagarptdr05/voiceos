import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, CornerDownLeft, History, Loader2, Sparkles, X } from 'lucide-react';
import { useCommandCenter } from '../../store/CommandCenter';
import { useStore } from '../../store/AppStore';
import { EXAMPLE_COMMANDS } from '../../lib/commands';
import { cn, timeAgo } from '../../lib/utils';
import { MicButton, Waveform } from './VoiceOrb';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
export const MOD = isMac ? '⌘' : 'Ctrl';

export function CommandBar() {
  const { input, setInput, run, processing, lastResult, dismissResult, voice, inputRef } = useCommandCenter();
  const { commands, projects, workflows, settings } = useStore();
  const [focused, setFocused] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [histIdx, setHistIdx] = useState(-1);
  const wrap = useRef<HTMLDivElement>(null);

  const history = useMemo(() => {
    const seen = new Set<string>();
    return commands.filter((c) => {
      const k = c.input.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [commands]);

  // Suggestions: example commands + entity-aware completions, filtered by what's typed.
  const suggestions = useMemo(() => {
    if (!settings.commands.showSuggestions) return [];
    const q = input.trim().toLowerCase();
    const dynamic = [
      ...projects.slice(0, 6).map((p) => `Open project ${p.name}`),
      ...workflows.slice(0, 4).map((w) => `Run workflow ${w.name}`),
      ...projects.slice(0, 3).map((p) => `Mark ${p.name} as completed`),
    ];
    const pool = [...EXAMPLE_COMMANDS, ...dynamic];
    if (!q) return EXAMPLE_COMMANDS.slice(0, 6);
    const words = q.split(/\s+/);
    return pool
      .filter((c) => {
        const l = c.toLowerCase();
        return l !== q && words.every((w) => l.includes(w));
      })
      .slice(0, 6);
  }, [input, projects, workflows, settings.commands.showSuggestions]);

  const showSuggest = focused && !historyOpen && suggestions.length > 0 && voice.state !== 'listening';

  useEffect(() => setActive(-1), [input]);

  useEffect(() => {
    if (!historyOpen) return;
    const h = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setHistoryOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [historyOpen]);

  const submit = async (text = input) => {
    const t = text.trim();
    if (!t || processing) return;
    setInput('');
    setHistIdx(-1);
    setHistoryOpen(false);
    setFocused(false); // hide suggestions until the user types again
    await run(t, 'text');
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (showSuggest && active >= 0) void submit(suggestions[active]);
      else void submit();
      return;
    }
    if (e.key === 'Escape') {
      if (input) setInput('');
      else (e.target as HTMLInputElement).blur();
      setHistoryOpen(false);
      return;
    }
    if (e.key === 'Tab' && showSuggest && active >= 0) {
      e.preventDefault();
      setInput(suggestions[active]);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (showSuggest) setActive((a) => Math.min(suggestions.length - 1, a + 1));
      else if (histIdx > 0) {
        setHistIdx(histIdx - 1);
        setInput(history[histIdx - 1].input);
      } else if (histIdx === 0) {
        setHistIdx(-1);
        setInput('');
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (showSuggest && active > 0) setActive((a) => a - 1);
      else if (showSuggest && active === 0) setActive(-1);
      else if (!input || histIdx >= 0) {
        const next = Math.min(history.length - 1, histIdx + 1);
        if (next >= 0 && history[next]) {
          setHistIdx(next);
          setInput(history[next].input);
          setFocused(false); // hide suggestions while browsing history
        }
      }
    }
  };

  const listening = voice.state === 'listening' || voice.state === 'requesting';

  return (
    <div ref={wrap} className="relative shrink-0 border-t border-line bg-bg/90 px-3 pb-3 pt-2 backdrop-blur sm:px-6 sm:pb-4">
      {/* Response / voice feedback line */}
      <AnimatePresence mode="wait">
        {listening || voice.state === 'processing' ? (
          <motion.div
            key="listening"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mb-2 flex items-center gap-3 rounded-xl border border-accent/25 bg-accent/[0.06] px-3 py-2 text-sm"
            role="status"
            aria-live="polite"
          >
            <Waveform active={listening} />
            <span className="font-medium text-accent">{voice.state === 'requesting' ? 'Starting microphone…' : voice.state === 'processing' ? 'Processing' : 'Listening'}</span>
            <span className="min-w-0 flex-1 truncate text-muted">{voice.interim ? `“${voice.interim}”` : 'Speak your command…'}</span>
            {listening && (
              <button onClick={voice.cancel} className="rounded-md px-2 py-0.5 text-xs text-muted hover:bg-white/5 hover:text-fg">
                Cancel
              </button>
            )}
          </motion.div>
        ) : voice.error ? (
          <motion.div
            key="voice-error"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mb-2 flex items-start gap-2.5 rounded-xl border border-warn/25 bg-warn/[0.05] px-3 py-2 text-sm"
            role="alert"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
            <span className="flex-1 text-muted">{voice.error}</span>
            <button onClick={voice.clearError} className="rounded-md p-0.5 text-faint hover:text-fg" aria-label="Dismiss voice message">
              <X className="size-3.5" />
            </button>
          </motion.div>
        ) : lastResult && Date.now() - lastResult.at < 60_000 ? (
          <motion.div
            key={lastResult.at}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={cn('mb-2 rounded-xl border px-3 py-2 text-sm', lastResult.ok ? 'border-line bg-surface' : 'border-warn/25 bg-warn/[0.04]')}
            role="status"
            aria-live="polite"
          >
            <div className="flex items-start gap-2.5">
              {lastResult.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden /> : <AlertCircle className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />}
              <p className="min-w-0 flex-1 text-muted">
                <span className="sr-only">{lastResult.ok ? 'Done: ' : 'Not completed: '}</span>
                {lastResult.message}
              </p>
              <button onClick={dismissResult} className="rounded-md p-0.5 text-faint hover:text-fg" aria-label="Dismiss response">
                <X className="size-3.5" />
              </button>
            </div>
            {lastResult.suggestions && lastResult.suggestions.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5 pl-6">
                {lastResult.suggestions.map((s) => (
                  <button
                    key={s}
                    onClick={() => void submit(s)}
                    className="rounded-full border border-line-strong bg-surface-2 px-2.5 py-1 text-xs text-muted transition hover:border-accent/40 hover:text-fg"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Suggestions / history popovers */}
      <AnimatePresence>
        {(showSuggest || historyOpen) && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.12 }}
            className="absolute bottom-full left-3 right-3 z-40 mb-1 overflow-hidden rounded-xl border border-line-strong bg-surface-2 shadow-2xl shadow-black/50 sm:left-6 sm:right-6"
          >
            {historyOpen ? (
              <div>
                <div className="flex items-center justify-between border-b border-line px-3 py-2">
                  <p className="eyebrow">Command history</p>
                  <button onClick={() => setHistoryOpen(false)} className="rounded p-0.5 text-faint hover:text-fg" aria-label="Close history">
                    <X className="size-3.5" />
                  </button>
                </div>
                {history.length === 0 ? (
                  <p className="px-3 py-6 text-center text-sm text-faint">No commands yet.</p>
                ) : (
                  <ul className="max-h-72 overflow-y-auto p-1.5" aria-label="Previous commands">
                    {history.slice(0, 30).map((c) => (
                      <li key={c.id}>
                        <button
                          onClick={() => void submit(c.input)}
                          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-muted hover:bg-white/[0.05] hover:text-fg"
                        >
                          {c.success ? <CheckCircle2 className="size-3.5 shrink-0 text-ok" aria-label="Succeeded" /> : <AlertCircle className="size-3.5 shrink-0 text-warn" aria-label="Not completed" />}
                          <span className="flex-1 truncate">{c.input}</span>
                          <span className="text-[11px] text-faint">{c.source === 'voice' ? 'voice · ' : ''}{timeAgo(c.timestamp)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <ul id="command-suggestions" role="listbox" aria-label="Suggested commands" className="p-1.5">
                <li className="px-2.5 pb-1 pt-1.5" role="presentation">
                  <p className="eyebrow">{input.trim() ? 'Matching commands' : 'Try saying'}</p>
                </li>
                {suggestions.map((s, i) => (
                  <li key={s} role="option" aria-selected={i === active} id={`cmd-sug-${i}`}>
                    <button
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => void submit(s)}
                      className={cn('flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm', i === active ? 'bg-white/[0.06] text-fg' : 'text-muted')}
                    >
                      <Sparkles className="size-3.5 shrink-0 text-faint" aria-hidden />
                      <span className="flex-1 truncate">{s}</span>
                      {i === active && <CornerDownLeft className="size-3.5 text-faint" aria-hidden />}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        className={cn(
          'flex items-center gap-2 rounded-2xl border bg-surface p-1.5 pl-2 transition-colors',
          focused || listening ? 'border-accent/40 shadow-[0_0_0_3px_color-mix(in_oklab,var(--accent)_10%,transparent)]' : 'border-line-strong',
        )}
      >
        <MicButton state={voice.state} supported={voice.supported} enabled={voice.enabled} onClick={voice.toggle} size="sm" />
        <label htmlFor="command-input" className="sr-only">
          Command
        </label>
        <input
          id="command-input"
          ref={inputRef}
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setHistIdx(-1);
            setFocused(true);
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 120)}
          onKeyDown={onKeyDown}
          placeholder={listening ? 'Listening…' : voice.supported && voice.enabled ? 'Type a command or press the mic — e.g. “Create a project called Nexus”' : 'Type a command — e.g. “Show high-risk transactions”'}
          className="h-9 min-w-0 flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-faint"
          autoComplete="off"
          spellCheck={false}
          role="combobox"
          aria-expanded={showSuggest}
          aria-controls="command-suggestions"
          aria-activedescendant={showSuggest && active >= 0 ? `cmd-sug-${active}` : undefined}
          aria-describedby="command-hint"
        />
        {input && (
          <button type="button" onClick={() => setInput('')} className="rounded-lg p-1.5 text-faint hover:bg-white/5 hover:text-fg" aria-label="Clear input">
            <X className="size-4" />
          </button>
        )}
        <span id="command-hint" className="hidden items-center gap-1 pr-1 text-faint md:flex">
          <span className="kbd">{MOD}</span>
          <span className="kbd">K</span>
          <span className="sr-only">to focus the command bar. Press {MOD} J to toggle voice. Up arrow recalls history.</span>
        </span>
        <button
          type="button"
          onClick={() => setHistoryOpen((o) => !o)}
          className={cn('grid size-9 place-items-center rounded-[10px] text-muted transition hover:bg-white/[0.05] hover:text-fg', historyOpen && 'bg-white/[0.06] text-fg')}
          aria-label="Command history"
          aria-expanded={historyOpen}
          title="Command history"
        >
          <History className="size-4" />
        </button>
        <button
          type="submit"
          disabled={!input.trim() || processing}
          className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-accent px-3 text-sm font-medium text-accent-ink transition hover:bg-accent-strong disabled:cursor-not-allowed disabled:opacity-40"
          aria-label="Run command"
        >
          {processing ? <Loader2 className="size-4 animate-spin" /> : <CornerDownLeft className="size-4" />}
          <span className="hidden sm:inline">Run</span>
        </button>
      </form>
    </div>
  );
}
