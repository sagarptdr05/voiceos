// Connects the command parser, voice recognition, and real application actions.
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { EXAMPLE_COMMANDS, PAGE_TITLES, parseCommand, type ParsedCommand } from '../lib/commands';
import { generateWorkflowFromText, validateWorkflowGraph } from '../lib/workflow';
import { findRiskColumn, summarizeRisk } from '../lib/risk';
import { buildReport, REPORT_META } from '../lib/reports';
import { fmtPct, similarity, uid } from '../lib/utils';
import { speak, useSpeechRecognition, type VoiceState } from '../hooks/useSpeechRecognition';
import { useStore } from './AppStore';
import { useRouter } from './Router';
import { useToast } from './Toasts';
import { useConfirm } from './Confirm';
import { useUI } from './UI';
import type { Project, Workflow } from '../types';

export interface CommandResult {
  ok: boolean;
  input: string;
  intent: ParsedCommand['intent'];
  message: string;
  suggestions?: string[];
  source: 'voice' | 'text';
  at: number;
}

interface CommandCenterValue {
  input: string;
  setInput: (v: string) => void;
  run: (text: string, source?: 'voice' | 'text') => Promise<CommandResult>;
  processing: boolean;
  lastResult: CommandResult | null;
  dismissResult: () => void;
  voice: {
    supported: boolean;
    enabled: boolean;
    state: VoiceState;
    interim: string;
    error: string | null;
    toggle: () => void;
    cancel: () => void;
    clearError: () => void;
  };
  inputRef: React.RefObject<HTMLInputElement>;
  focusInput: () => void;
}

const Ctx = createContext<CommandCenterValue | null>(null);

/** Resolve a spoken/typed name to one item: exact → prefix → substring → fuzzy. */
export function findByName<T extends { name: string }>(items: T[], query: string): { match?: T; ambiguous?: T[] } {
  const q = query.trim().toLowerCase();
  if (!q) return {};
  const exact = items.filter((i) => i.name.toLowerCase() === q);
  if (exact.length === 1) return { match: exact[0] };
  const prefix = items.filter((i) => i.name.toLowerCase().startsWith(q));
  if (prefix.length === 1) return { match: prefix[0] };
  const sub = items.filter((i) => i.name.toLowerCase().includes(q));
  if (sub.length === 1) return { match: sub[0] };
  if (sub.length > 1) return { ambiguous: sub };
  const scored = items.map((i) => ({ i, s: similarity(i.name, q) })).sort((a, b) => b.s - a.s);
  if (scored[0] && scored[0].s >= 0.6 && (!scored[1] || scored[0].s - scored[1].s > 0.08)) return { match: scored[0].i };
  return {};
}

export function CommandCenterProvider({ children }: { children: ReactNode }) {
  const store = useStore();
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const ui = useUI();
  const uiRef = useRef(ui);
  uiRef.current = ui;
  const [input, setInput] = useState('');
  const [processing, setProcessing] = useState(false);
  const [lastResult, setLastResult] = useState<CommandResult | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Keep latest store/router in refs so `run` stays stable and never reads stale state.
  const storeRef = useRef(store);
  storeRef.current = store;
  const routerRef = useRef(router);
  routerRef.current = router;

  const execute = useCallback(
    async (cmd: ParsedCommand, raw: string): Promise<{ ok: boolean; message: string; suggestions?: string[] }> => {
      const s = storeRef.current;
      const nav = routerRef.current.navigate;
      const notFoundProject = (name: string, amb?: Project[]) =>
        amb
          ? { ok: false, message: `"${name}" matches ${amb.length} projects: ${amb.slice(0, 4).map((p) => p.name).join(', ')}. Be more specific.` }
          : {
              ok: false,
              message: `No project named "${name}" was found.`,
              suggestions: s.projects.slice(0, 3).map((p) => `Open project ${p.name}`),
            };
      const notFoundWorkflow = (name: string, amb?: Workflow[]) =>
        amb
          ? { ok: false, message: `"${name}" matches ${amb.length} workflows: ${amb.slice(0, 4).map((w) => w.name).join(', ')}. Be more specific.` }
          : {
              ok: false,
              message: `No workflow named "${name}" was found.`,
              suggestions: s.workflows.slice(0, 3).map((w) => `Run workflow ${w.name}`),
            };

      switch (cmd.intent) {
        case 'navigate':
          nav(cmd.page === 'dashboard' ? '/' : `/${cmd.page}`);
          return { ok: true, message: `Opened ${PAGE_TITLES[cmd.page]}.` };

        case 'help':
          nav('/help');
          return { ok: true, message: 'Opened Help. Here are a few things you can say:', suggestions: EXAMPLE_COMMANDS.slice(0, 4) };

        case 'create_project': {
          const r = s.addProject({ name: cmd.name, priority: cmd.priority, status: cmd.status, description: cmd.description });
          if (!r.ok) return { ok: false, message: r.error };
          toast.success(`Project "${r.value.name}" created`, `${r.value.status} · ${r.value.priority} priority`);
          if (s.settings.commands.navigateAfterCreate) nav(`/projects/${r.value.id}`);
          return {
            ok: true,
            message: `Created project "${r.value.name}" (${r.value.status}, ${r.value.priority} priority). It now appears in Projects and on the dashboard.`,
          };
        }

        case 'delete_project': {
          const { match, ambiguous } = findByName(s.projects, cmd.name);
          if (!match) return notFoundProject(cmd.name, ambiguous);
          if (s.settings.commands.confirmDestructive) {
            const yes = await confirm({
              title: 'Delete project?',
              description: (
                <>
                  <span className="text-fg">“{match.name}”</span> will be permanently removed from this workspace. This can’t be undone.
                </>
              ),
              confirmLabel: 'Delete project',
              tone: 'danger',
            });
            if (!yes) return { ok: false, message: `Deletion cancelled. "${match.name}" was not deleted.` };
          }
          const r = storeRef.current.deleteProject(match.id);
          if (!r.ok) return { ok: false, message: r.error };
          toast.success(`Deleted "${match.name}"`);
          if (routerRef.current.path === `/projects/${match.id}`) nav('/projects');
          return { ok: true, message: `Deleted project "${match.name}".` };
        }

        case 'update_project': {
          const { match, ambiguous } = findByName(s.projects, cmd.name);
          if (!match) return notFoundProject(cmd.name, ambiguous);
          const r = s.updateProject(match.id, { status: cmd.status, priority: cmd.priority, progress: cmd.progress });
          if (!r.ok) return { ok: false, message: r.error };
          const parts = [
            cmd.status && `status ${r.value.status}`,
            cmd.priority && `priority ${r.value.priority}`,
            cmd.progress !== undefined && `progress ${r.value.progress}%`,
          ].filter(Boolean);
          toast.success(`Updated "${match.name}"`, parts.join(' · '));
          return { ok: true, message: `Updated "${match.name}": ${parts.join(', ')}.` };
        }

        case 'open_project': {
          const { match, ambiguous } = findByName(s.projects, cmd.name);
          if (!match) return notFoundProject(cmd.name, ambiguous);
          nav(`/projects/${match.id}`);
          return { ok: true, message: `Opened "${match.name}".` };
        }

        case 'list_projects': {
          nav(cmd.status ? `/projects?status=${cmd.status}` : '/projects');
          const n = cmd.status ? s.projects.filter((p) => p.status === cmd.status).length : s.projects.length;
          return { ok: true, message: `Showing ${n} ${cmd.status ? `${cmd.status} ` : ''}project${n === 1 ? '' : 's'}.` };
        }

        case 'search': {
          nav(`/search?q=${encodeURIComponent(cmd.query)}`);
          const q = cmd.query.toLowerCase();
          const n =
            s.projects.filter((p) => `${p.name} ${p.description}`.toLowerCase().includes(q)).length +
            s.workflows.filter((w) => `${w.name} ${w.description}`.toLowerCase().includes(q)).length;
          return { ok: true, message: `Searching for "${cmd.query}" — ${n} project/workflow match${n === 1 ? '' : 'es'}.` };
        }

        case 'show_analytics': {
          const qs = new URLSearchParams();
          if (cmd.range) qs.set('range', cmd.range);
          if (cmd.category && cmd.category !== 'all') qs.set('category', cmd.category);
          nav(`/analytics${qs.toString() ? `?${qs}` : ''}`);
          const label = { '7d': 'the last 7 days', '30d': 'the last 30 days', '90d': 'the last 90 days', all: 'all time' };
          return {
            ok: true,
            message: `Showing analytics${cmd.category ? ` for ${cmd.category}s` : ''}${cmd.range ? ` over ${label[cmd.range]}` : ''}.`,
          };
        }

        case 'create_workflow': {
          const g = generateWorkflowFromText(cmd.description || cmd.name || '', cmd.name);
          let name = g.name;
          let n = 2;
          while (s.workflows.some((w) => w.name.toLowerCase() === name.toLowerCase())) name = `${g.name} ${n++}`;
          const now = new Date().toISOString();
          const wf: Workflow = {
            id: uid('wf'),
            name,
            description: g.description,
            nodes: g.nodes,
            edges: g.edges,
            source: 'command',
            runs: [],
            createdAt: now,
            updatedAt: now,
            isDemo: false,
          };
          s.saveWorkflow(wf);
          toast.success(`Workflow "${name}" created`, `${g.nodes.length} nodes, ${g.edges.length} connections`);
          nav(`/workflows/${wf.id}`);
          return { ok: true, message: `Built "${name}" with ${g.nodes.length} nodes: ${g.steps.join(' → ')}. Open in the editor to adjust.` };
        }

        case 'run_workflow': {
          let wf: Workflow | undefined;
          if (cmd.name) {
            const { match, ambiguous } = findByName(s.workflows, cmd.name);
            if (!match) return notFoundWorkflow(cmd.name, ambiguous);
            wf = match;
          } else {
            const seg = routerRef.current.segments;
            wf = seg[0] === 'workflows' && seg[1] ? s.workflows.find((w) => w.id === seg[1]) : s.workflows.length === 1 ? s.workflows[0] : undefined;
            if (!wf)
              return {
                ok: false,
                message: 'Which workflow should I run?',
                suggestions: s.workflows.slice(0, 3).map((w) => `Run workflow ${w.name}`),
              };
          }
          const errors = validateWorkflowGraph(wf.nodes, wf.edges).filter((i) => i.severity === 'error');
          if (errors.length) {
            nav(`/workflows/${wf.id}`);
            return { ok: false, message: `"${wf.name}" can't run yet: ${errors[0].message}${errors.length > 1 ? ` (+${errors.length - 1} more)` : ''}` };
          }
          nav(`/workflows/${wf.id}?autorun=${Date.now()}`);
          return { ok: true, message: `Starting a local simulated run of "${wf.name}". No external systems are contacted.` };
        }

        case 'analyze_dataset': {
          const ds = s.dataset;
          if (!ds) {
            nav('/data');
            return { ok: false, message: 'No dataset is loaded. Upload a CSV in the Data Explorer or say "load the demo dataset".', suggestions: ['Load the demo dataset'] };
          }
          if (!ds.rows.length) return { ok: false, message: `"${ds.name}" has no data rows to analyze.` };
          const col = findRiskColumn(ds.columns);
          const sum = col ? summarizeRisk(ds.rows, col) : null;
          s.recordAnalysis({
            datasetName: ds.name,
            source: ds.source,
            rowCount: ds.rows.length,
            high: sum?.high ?? 0,
            medium: sum?.medium ?? 0,
            low: sum?.low ?? 0,
            invalidRisk: sum?.invalid ?? 0,
          });
          nav(`/data?tab=${col ? 'risk' : 'quality'}`);
          const wantedUpload = /upload/i.test(raw) && ds.source === 'demo';
          const prefix = wantedUpload ? 'No file has been uploaded yet, so I analyzed the synthetic demo dataset. ' : '';
          const body = sum
            ? `Analyzed ${ds.rows.length.toLocaleString()} rows: ${sum.high} high-risk (${fmtPct(sum.high / sum.total, 1)}), ${sum.medium} medium, ${sum.low} lower, ${sum.invalid} missing/invalid scores.`
            : `Profiled ${ds.rows.length.toLocaleString()} rows × ${ds.columns.length} columns. No risk_score column, so risk tiers are unavailable.`;
          toast.success('Dataset analyzed', ds.source === 'demo' ? 'Synthetic demo data' : ds.name);
          return { ok: true, message: prefix + body + (ds.source === 'demo' && !wantedUpload ? ' (Synthetic demo data.)' : '') };
        }

        case 'load_demo_dataset':
          s.loadDemoDataset();
          nav('/data');
          return { ok: true, message: 'Loaded the synthetic demo transaction dataset (600 rows).' };

        case 'show_risk': {
          const ds = s.dataset;
          if (!ds) return { ok: false, message: 'No dataset is loaded, so there are no transactions to filter.', suggestions: ['Load the demo dataset'] };
          const col = findRiskColumn(ds.columns);
          if (!col) {
            nav('/data');
            return { ok: false, message: `"${ds.name}" has no risk_score column, so risk tiers can't be computed.` };
          }
          const sum = summarizeRisk(ds.rows, col);
          nav(`/data?tab=risk&risk=${cmd.level}`);
          const count = sum[cmd.level];
          const label = cmd.level === 'low' ? 'lower' : cmd.level;
          return {
            ok: true,
            message: `Showing ${count.toLocaleString()} ${label}-risk record${count === 1 ? '' : 's'} from ${ds.source === 'demo' ? 'the synthetic demo dataset' : `"${ds.name}"`}.`,
          };
        }

        case 'generate_report': {
          const rep = buildReport(cmd.reportType, cmd.range ?? '30d', s);
          s.addReport(rep);
          nav(`/reports?id=${rep.id}`);
          toast.success(`${REPORT_META[cmd.reportType].title} generated`, 'Preview it, then print or save as PDF.');
          return { ok: true, message: `Generated the ${REPORT_META[cmd.reportType].title} (${rep.rangeLabel}). Use "Print / Save PDF" to export.` };
        }

        case 'clear_history':
          s.clearCommands();
          return { ok: true, message: 'Command history cleared.' };

        case 'toggle_panel': {
          const u = uiRef.current;
          if (cmd.panel === 'sidebar') {
            if (!window.matchMedia('(min-width: 1024px)').matches) {
              u.setNavOpen(!u.navOpen);
              return { ok: true, message: u.navOpen ? 'Navigation closed.' : 'Navigation opened.' };
            }
            s.updateSettings({ sidebarCollapsed: !s.settings.sidebarCollapsed });
            return { ok: true, message: s.settings.sidebarCollapsed ? 'Sidebar expanded.' : 'Sidebar collapsed.' };
          }
          u.toggleAI();
          return { ok: true, message: u.aiOpen ? 'AI Core panel hidden.' : 'AI Core panel shown.' };
        }

        case 'invalid':
          return { ok: false, message: cmd.message, suggestions: cmd.suggestions };

        case 'unknown':
          return {
            ok: false,
            message: `I couldn't match "${raw.trim().slice(0, 60)}" to a supported command. Nothing was changed. Try one of these:`,
            suggestions: cmd.suggestions,
          };
      }
    },
    [toast, confirm],
  );

  const run = useCallback(
    async (text: string, source: 'voice' | 'text' = 'text'): Promise<CommandResult> => {
      const raw = text.trim();
      const cmd = parseCommand(raw);
      setProcessing(true);
      let out: { ok: boolean; message: string; suggestions?: string[] };
      try {
        out = await execute(cmd, raw);
      } catch (err) {
        out = { ok: false, message: `Something went wrong: ${err instanceof Error ? err.message : 'unknown error'}. Nothing was changed.` };
      } finally {
        setProcessing(false);
      }
      const result: CommandResult = { ...out, input: raw, intent: cmd.intent, source, at: Date.now() };
      setLastResult(result);
      if (raw) storeRef.current.recordCommand({ input: raw, source, intent: cmd.intent, success: out.ok, response: out.message });
      const userCancelled = out.message.startsWith('Deletion cancelled');
      if (!out.ok && !userCancelled && cmd.intent !== 'unknown' && cmd.intent !== 'invalid') toast.error('Command not completed', out.message);
      const st = storeRef.current.settings;
      if (source === 'voice' && st.voice.spokenFeedback) speak(out.message, st.voice.language);
      return result;
    },
    [execute, toast],
  );

  const runRef = useRef(run);
  runRef.current = run;

  const onFinal = useCallback((transcript: string) => {
    const st = storeRef.current.settings;
    if (st.voice.autoExecute) {
      setInput('');
      void runRef.current(transcript, 'voice');
    } else {
      setInput(transcript);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, []);

  const speech = useSpeechRecognition({ lang: store.settings.voice.language, onFinal });

  const toggle = useCallback(() => {
    if (!storeRef.current.settings.voice.enabled) {
      toast.info('Voice input is turned off', 'Enable it in Settings → Voice, or type your command.');
      return;
    }
    if (!speech.supported) {
      toast.warning('Voice not supported in this browser', 'Use Chrome, Edge or Safari for voice — or type your command below.');
      inputRef.current?.focus();
      return;
    }
    if (speech.state === 'listening' || speech.state === 'requesting') speech.stop();
    else speech.start();
  }, [speech, toast]);

  const focusInput = useCallback(() => inputRef.current?.focus(), []);

  const value = useMemo<CommandCenterValue>(
    () => ({
      input,
      setInput,
      run,
      processing,
      lastResult,
      dismissResult: () => setLastResult(null),
      voice: {
        supported: speech.supported,
        enabled: store.settings.voice.enabled,
        state: speech.state,
        interim: speech.interim,
        error: speech.error,
        toggle,
        cancel: speech.cancel,
        clearError: speech.clearError,
      },
      inputRef,
      focusInput,
    }),
    [input, run, processing, lastResult, speech, store.settings.voice.enabled, toggle, focusInput],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCommandCenter(): CommandCenterValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useCommandCenter must be used inside <CommandCenterProvider>');
  return v;
}
