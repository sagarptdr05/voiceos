import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type {
  ActivityEvent,
  ActivityType,
  AnalysisRun,
  AppNotification,
  CommandRecord,
  Dataset,
  Project,
  Report,
  Settings,
  Workflow,
  WorkflowRun,
} from '../types';
import { arrayOf, clearAll, isObj, isStr, loadItem, saveItem, storageAvailable } from '../lib/storage';
import {
  DEFAULT_SETTINGS,
  validateActivity,
  validateAnalysisRun,
  validateCommand,
  validateNotification,
  validateProject,
  validateReport,
  validateSettings,
  validateWorkflow,
} from '../lib/schema';
import { demoActivity, demoProjects, demoTransactions, demoWorkflows, welcomeEvent } from '../data/demo';
import { uid } from '../lib/utils';

const LIMITS = { activity: 2000, commands: 100, notifications: 60, analysis: 100, reports: 25 };
const MAX_PERSISTED_DATASET_CHARS = 3_500_000;

export interface ProjectInput {
  name: string;
  description?: string;
  status?: Project['status'];
  priority?: Project['priority'];
  progress?: number;
  tasksTotal?: number;
  tasksCompleted?: number;
  tags?: string[];
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

interface PersistedDataset {
  kind: 'demo' | 'upload' | 'none';
  dataset?: Dataset;
}

function validatePersistedDataset(v: unknown): PersistedDataset | null {
  if (!isObj(v) || !isStr(v.kind)) return null;
  if (v.kind === 'demo' || v.kind === 'none') return { kind: v.kind };
  if (v.kind !== 'upload' || !isObj(v.dataset)) return null;
  const d = v.dataset;
  if (!isStr(d.name) || !Array.isArray(d.columns) || !Array.isArray(d.rows)) return null;
  const columns = d.columns.filter(isStr);
  const rows = d.rows.filter(isObj).map((r) => {
    const o: Record<string, string> = {};
    for (const c of columns) o[c] = isStr(r[c]) ? (r[c] as string) : '';
    return o;
  });
  return {
    kind: 'upload',
    dataset: {
      name: d.name,
      source: 'upload',
      columns,
      rows,
      loadedAt: isStr(d.loadedAt) ? d.loadedAt : new Date().toISOString(),
      sizeBytes: typeof d.sizeBytes === 'number' ? d.sizeBytes : 0,
      warnings: Array.isArray(d.warnings) ? d.warnings.filter(isStr) : [],
    },
  };
}

interface Initial {
  projects: Project[];
  workflows: Workflow[];
  activity: ActivityEvent[];
  commands: CommandRecord[];
  notifications: AppNotification[];
  analysisRuns: AnalysisRun[];
  reports: Report[];
  settings: Settings;
  dataset: Dataset | null;
  recovered: string[];
  datasetPersisted: boolean;
}

function seedInitial(): Omit<Initial, 'recovered' | 'datasetPersisted' | 'settings'> {
  const now = Date.now();
  return {
    projects: demoProjects(now),
    workflows: demoWorkflows(now),
    activity: [welcomeEvent(), ...demoActivity(now)],
    commands: [],
    notifications: [
      {
        id: uid('ntf'),
        title: 'Welcome to VOICEOS',
        body: 'Demo data is loaded and labeled. Try typing or saying "help me".',
        level: 'info',
        read: false,
        timestamp: new Date(now).toISOString(),
        href: '#/help',
      },
    ],
    analysisRuns: [],
    reports: [],
    dataset: demoTransactions(now),
  };
}

function loadInitial(): Initial {
  const recovered: string[] = [];
  const track = <T,>(key: string, r: { value: T; recovered: boolean }) => {
    if (r.recovered) recovered.push(key);
    return r.value;
  };
  const settings = track('settings', loadItem('settings', validateSettings, DEFAULT_SETTINGS));
  const initialized = loadItem('initialized', (v) => (v === true ? true : null), false).value;
  if (!initialized) {
    return { ...seedInitial(), settings, recovered, datasetPersisted: true };
  }
  const list = <T,>(key: string, item: (x: unknown) => T | null) =>
    track(key, loadItem<T[]>(key, (v) => arrayOf(v, item), []));

  const ds = track('dataset', loadItem<PersistedDataset>('dataset', validatePersistedDataset, { kind: 'demo' }));
  return {
    projects: list('projects', validateProject),
    workflows: list('workflows', validateWorkflow),
    activity: list('activity', validateActivity),
    commands: list('commands', validateCommand),
    notifications: list('notifications', validateNotification),
    analysisRuns: list('analysisRuns', validateAnalysisRun),
    reports: list('reports', validateReport),
    settings,
    dataset: ds.kind === 'demo' ? demoTransactions() : ds.kind === 'upload' ? ds.dataset ?? null : null,
    recovered,
    datasetPersisted: true,
  };
}

export interface AppStore {
  projects: Project[];
  workflows: Workflow[];
  activity: ActivityEvent[];
  commands: CommandRecord[];
  notifications: AppNotification[];
  analysisRuns: AnalysisRun[];
  reports: Report[];
  settings: Settings;
  dataset: Dataset | null;
  datasetPersisted: boolean;
  storageOk: boolean;
  recoveredKeys: string[];

  addProject: (input: ProjectInput) => Result<Project>;
  updateProject: (id: string, patch: Partial<ProjectInput>) => Result<Project>;
  deleteProject: (id: string) => Result<Project>;

  saveWorkflow: (wf: Workflow) => Workflow;
  deleteWorkflow: (id: string) => Result<Workflow>;
  recordWorkflowRun: (id: string, run: WorkflowRun) => void;

  logActivity: (type: ActivityType, action: string, message: string) => void;
  recordCommand: (rec: Omit<CommandRecord, 'id' | 'timestamp'>) => void;
  clearCommands: () => void;

  notify: (n: Omit<AppNotification, 'id' | 'read' | 'timestamp'>) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;

  setDataset: (ds: Dataset) => void;
  loadDemoDataset: () => void;
  clearDataset: () => void;
  recordAnalysis: (run: Omit<AnalysisRun, 'id' | 'timestamp'>) => AnalysisRun;

  addReport: (r: Report) => void;
  deleteReport: (id: string) => void;

  updateSettings: (patch: Partial<Settings>) => void;
  resetToDemo: () => void;
  clearEverything: () => void;
  removeDemoData: () => void;
}

const Ctx = createContext<AppStore | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const init = useRef<Initial | null>(null);
  if (!init.current) init.current = loadInitial();
  const i = init.current;

  const [projects, setProjects] = useState(i.projects);
  const [workflows, setWorkflows] = useState(i.workflows);
  const [activity, setActivity] = useState(i.activity);
  const [commands, setCommands] = useState(i.commands);
  const [notifications, setNotifications] = useState(i.notifications);
  const [analysisRuns, setAnalysisRuns] = useState(i.analysisRuns);
  const [reports, setReports] = useState(i.reports);
  const [settings, setSettings] = useState(i.settings);
  const [dataset, setDatasetState] = useState<Dataset | null>(i.dataset);
  const [datasetPersisted, setDatasetPersisted] = useState(true);
  const [storageOk] = useState(storageAvailable);

  // ---- persistence ------------------------------------------------------
  useEffect(() => void saveItem('initialized', true), []);
  useEffect(() => void saveItem('projects', projects), [projects]);
  useEffect(() => void saveItem('workflows', workflows), [workflows]);
  useEffect(() => void saveItem('activity', activity), [activity]);
  useEffect(() => void saveItem('commands', commands), [commands]);
  useEffect(() => void saveItem('notifications', notifications), [notifications]);
  useEffect(() => void saveItem('analysisRuns', analysisRuns), [analysisRuns]);
  useEffect(() => void saveItem('reports', reports), [reports]);
  useEffect(() => void saveItem('settings', settings), [settings]);
  useEffect(() => {
    if (!dataset) {
      saveItem('dataset', { kind: 'none' });
      setDatasetPersisted(true);
    } else if (dataset.source === 'demo') {
      saveItem('dataset', { kind: 'demo' });
      setDatasetPersisted(true);
    } else {
      const payload = { kind: 'upload', dataset };
      const size = JSON.stringify(payload).length;
      const ok = size <= MAX_PERSISTED_DATASET_CHARS && saveItem('dataset', payload);
      if (!ok) saveItem('dataset', { kind: 'none' });
      setDatasetPersisted(ok);
    }
  }, [dataset]);

  // ---- helpers ------------------------------------------------------------
  const logActivity = useCallback((type: ActivityType, action: string, message: string) => {
    setActivity((a) =>
      [{ id: uid('evt'), type, action, message, timestamp: new Date().toISOString(), isDemo: false }, ...a].slice(0, LIMITS.activity),
    );
  }, []);

  const projectsRef = useRef(projects);
  projectsRef.current = projects;
  const workflowsRef = useRef(workflows);
  workflowsRef.current = workflows;

  const addProject = useCallback(
    (input: ProjectInput): Result<Project> => {
      const name = input.name.trim().replace(/\s+/g, ' ');
      if (!name) return { ok: false, error: 'Project name is required.' };
      if (name.length > 80) return { ok: false, error: 'Project name must be 80 characters or fewer.' };
      if (projectsRef.current.some((p) => p.name.toLowerCase() === name.toLowerCase()))
        return { ok: false, error: `A project named "${name}" already exists.` };
      const now = new Date().toISOString();
      const tasksTotal = Math.max(0, Math.round(input.tasksTotal ?? 0));
      const status = input.status ?? 'planning';
      const p: Project = {
        id: uid('prj'),
        name,
        description: (input.description ?? '').trim().slice(0, 1000),
        status,
        priority: input.priority ?? 'medium',
        progress: status === 'completed' ? 100 : Math.max(0, Math.min(100, Math.round(input.progress ?? 0))),
        tasksTotal,
        tasksCompleted: Math.max(0, Math.min(tasksTotal, Math.round(input.tasksCompleted ?? 0))),
        owner: 'You',
        tags: input.tags ?? [],
        createdAt: now,
        updatedAt: now,
        isDemo: false,
      };
      projectsRef.current = [p, ...projectsRef.current];
      setProjects(projectsRef.current);
      logActivity('project', 'created', `Created project "${name}"`);
      return { ok: true, value: p };
    },
    [logActivity],
  );

  const updateProject = useCallback(
    (id: string, patch: Partial<ProjectInput>): Result<Project> => {
      const cur = projectsRef.current.find((p) => p.id === id);
      if (!cur) return { ok: false, error: 'Project not found. It may have been deleted.' };
      let name = cur.name;
      if (patch.name !== undefined) {
        name = patch.name.trim().replace(/\s+/g, ' ');
        if (!name) return { ok: false, error: 'Project name is required.' };
        if (name.length > 80) return { ok: false, error: 'Project name must be 80 characters or fewer.' };
        if (projectsRef.current.some((p) => p.id !== id && p.name.toLowerCase() === name.toLowerCase()))
          return { ok: false, error: `A project named "${name}" already exists.` };
      }
      const status = patch.status ?? cur.status;
      const tasksTotal = Math.max(0, Math.round(patch.tasksTotal ?? cur.tasksTotal));
      let progress = Math.max(0, Math.min(100, Math.round(patch.progress ?? cur.progress)));
      if (patch.status === 'completed') progress = 100;
      const next: Project = {
        ...cur,
        name,
        description: patch.description !== undefined ? patch.description.trim().slice(0, 1000) : cur.description,
        status,
        priority: patch.priority ?? cur.priority,
        progress,
        tasksTotal,
        tasksCompleted: Math.max(0, Math.min(tasksTotal, Math.round(patch.tasksCompleted ?? cur.tasksCompleted))),
        tags: patch.tags ?? cur.tags,
        updatedAt: new Date().toISOString(),
      };
      projectsRef.current = projectsRef.current.map((p) => (p.id === id ? next : p));
      setProjects(projectsRef.current);
      const changes: string[] = [];
      if (cur.status !== next.status) changes.push(`status → ${next.status}`);
      if (cur.priority !== next.priority) changes.push(`priority → ${next.priority}`);
      if (cur.progress !== next.progress) changes.push(`progress → ${next.progress}%`);
      logActivity('project', 'updated', `Updated "${next.name}"${changes.length ? ` (${changes.join(', ')})` : ''}`);
      return { ok: true, value: next };
    },
    [logActivity],
  );

  const deleteProject = useCallback(
    (id: string): Result<Project> => {
      const cur = projectsRef.current.find((p) => p.id === id);
      if (!cur) return { ok: false, error: 'Project not found.' };
      projectsRef.current = projectsRef.current.filter((p) => p.id !== id);
      setProjects(projectsRef.current);
      logActivity('project', 'deleted', `Deleted project "${cur.name}"`);
      return { ok: true, value: cur };
    },
    [logActivity],
  );

  const saveWorkflow = useCallback(
    (wf: Workflow): Workflow => {
      const exists = workflowsRef.current.some((w) => w.id === wf.id);
      const saved = { ...wf, updatedAt: new Date().toISOString() };
      workflowsRef.current = exists
        ? workflowsRef.current.map((w) => (w.id === wf.id ? saved : w))
        : [saved, ...workflowsRef.current];
      setWorkflows(workflowsRef.current);
      logActivity('workflow', exists ? 'saved' : 'created', `${exists ? 'Saved' : 'Created'} workflow "${wf.name}" (${wf.nodes.length} nodes)`);
      return saved;
    },
    [logActivity],
  );

  const deleteWorkflow = useCallback(
    (id: string): Result<Workflow> => {
      const cur = workflowsRef.current.find((w) => w.id === id);
      if (!cur) return { ok: false, error: 'Workflow not found.' };
      workflowsRef.current = workflowsRef.current.filter((w) => w.id !== id);
      setWorkflows(workflowsRef.current);
      logActivity('workflow', 'deleted', `Deleted workflow "${cur.name}"`);
      return { ok: true, value: cur };
    },
    [logActivity],
  );

  const recordWorkflowRun = useCallback(
    (id: string, run: WorkflowRun) => {
      const cur = workflowsRef.current.find((w) => w.id === id);
      if (!cur) return;
      workflowsRef.current = workflowsRef.current.map((w) => (w.id === id ? { ...w, runs: [run, ...w.runs].slice(0, 50) } : w));
      setWorkflows(workflowsRef.current);
      logActivity('workflow', 'run', `Ran "${cur.name}" (simulated) — ${run.status === 'success' ? 'succeeded' : 'failed'}`);
    },
    [logActivity],
  );

  const recordCommand = useCallback((rec: Omit<CommandRecord, 'id' | 'timestamp'>) => {
    const full: CommandRecord = { ...rec, id: uid('cmd'), timestamp: new Date().toISOString() };
    setCommands((c) => [full, ...c].slice(0, LIMITS.commands));
    setActivity((a) =>
      [
        {
          id: uid('evt'),
          type: 'command' as const,
          action: rec.success ? 'executed' : 'failed',
          message: `${rec.source === 'voice' ? 'Voice' : 'Typed'} command: "${rec.input.slice(0, 80)}"${rec.success ? '' : ' (not completed)'}`,
          timestamp: full.timestamp,
          isDemo: false,
        },
        ...a,
      ].slice(0, LIMITS.activity),
    );
  }, []);

  const clearCommands = useCallback(() => setCommands([]), []);

  const notify = useCallback((n: Omit<AppNotification, 'id' | 'read' | 'timestamp'>) => {
    setNotifications((list) =>
      [{ ...n, id: uid('ntf'), read: false, timestamp: new Date().toISOString() }, ...list].slice(0, LIMITS.notifications),
    );
  }, []);
  const markNotificationRead = useCallback(
    (id: string) => setNotifications((l) => l.map((n) => (n.id === id ? { ...n, read: true } : n))),
    [],
  );
  const markAllNotificationsRead = useCallback(() => setNotifications((l) => l.map((n) => ({ ...n, read: true }))), []);
  const clearNotifications = useCallback(() => setNotifications([]), []);

  const setDataset = useCallback(
    (ds: Dataset) => {
      setDatasetState(ds);
      logActivity('data', 'loaded', `Loaded dataset "${ds.name}" (${ds.rows.length.toLocaleString()} rows)`);
    },
    [logActivity],
  );
  const loadDemoDataset = useCallback(() => {
    setDatasetState(demoTransactions());
    logActivity('data', 'loaded', 'Loaded the synthetic demo transaction dataset');
  }, [logActivity]);
  const clearDataset = useCallback(() => {
    setDatasetState(null);
    logActivity('data', 'cleared', 'Cleared the active dataset');
  }, [logActivity]);

  const recordAnalysis = useCallback(
    (run: Omit<AnalysisRun, 'id' | 'timestamp'>): AnalysisRun => {
      const full = { ...run, id: uid('ana'), timestamp: new Date().toISOString() };
      setAnalysisRuns((r) => [full, ...r].slice(0, LIMITS.analysis));
      logActivity('data', 'analyzed', `Analyzed "${run.datasetName}" — ${run.rowCount.toLocaleString()} rows, ${run.high} high-risk`);
      return full;
    },
    [logActivity],
  );

  const addReport = useCallback(
    (r: Report) => {
      setReports((l) => [r, ...l].slice(0, LIMITS.reports));
      logActivity('report', 'generated', `Generated "${r.title}"`);
    },
    [logActivity],
  );
  const deleteReport = useCallback((id: string) => setReports((l) => l.filter((r) => r.id !== id)), []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((s) => ({
      ...s,
      ...patch,
      voice: { ...s.voice, ...(patch.voice ?? {}) },
      commands: { ...s.commands, ...(patch.commands ?? {}) },
    }));
  }, []);

  const applySeed = useCallback((seed: ReturnType<typeof seedInitial>) => {
    projectsRef.current = seed.projects;
    workflowsRef.current = seed.workflows;
    setProjects(seed.projects);
    setWorkflows(seed.workflows);
    setActivity(seed.activity);
    setCommands(seed.commands);
    setNotifications(seed.notifications);
    setAnalysisRuns(seed.analysisRuns);
    setReports(seed.reports);
    setDatasetState(seed.dataset);
  }, []);

  const resetToDemo = useCallback(() => {
    clearAll();
    saveItem('initialized', true);
    applySeed(seedInitial());
    setSettings((s) => ({ ...DEFAULT_SETTINGS, userName: s.userName }));
  }, [applySeed]);

  const clearEverything = useCallback(() => {
    clearAll();
    saveItem('initialized', true);
    applySeed({
      projects: [],
      workflows: [],
      activity: [
        { id: uid('evt'), type: 'system', action: 'reset', message: 'Workspace cleared — starting empty', timestamp: new Date().toISOString(), isDemo: false },
      ],
      commands: [],
      notifications: [],
      analysisRuns: [],
      reports: [],
      dataset: null,
    });
    setSettings(DEFAULT_SETTINGS);
  }, [applySeed]);

  const removeDemoData = useCallback(() => {
    projectsRef.current = projectsRef.current.filter((p) => !p.isDemo);
    workflowsRef.current = workflowsRef.current.filter((w) => !w.isDemo);
    setProjects(projectsRef.current);
    setWorkflows(workflowsRef.current);
    setActivity((a) => a.filter((e) => !e.isDemo));
    setDatasetState((d) => (d?.source === 'demo' ? null : d));
    setAnalysisRuns((r) => r.filter((x) => x.source !== 'demo'));
    setReports((r) => r.filter((x) => !x.containsDemoData));
    logActivity('system', 'cleanup', 'Removed all demo data; user records kept');
  }, [logActivity]);

  const value = useMemo<AppStore>(
    () => ({
      projects,
      workflows,
      activity,
      commands,
      notifications,
      analysisRuns,
      reports,
      settings,
      dataset,
      datasetPersisted,
      storageOk,
      recoveredKeys: i.recovered,
      addProject,
      updateProject,
      deleteProject,
      saveWorkflow,
      deleteWorkflow,
      recordWorkflowRun,
      logActivity,
      recordCommand,
      clearCommands,
      notify,
      markNotificationRead,
      markAllNotificationsRead,
      clearNotifications,
      setDataset,
      loadDemoDataset,
      clearDataset,
      recordAnalysis,
      addReport,
      deleteReport,
      updateSettings,
      resetToDemo,
      clearEverything,
      removeDemoData,
    }),
    [
      projects, workflows, activity, commands, notifications, analysisRuns, reports, settings, dataset, datasetPersisted, storageOk, i.recovered,
      addProject, updateProject, deleteProject, saveWorkflow, deleteWorkflow, recordWorkflowRun, logActivity, recordCommand, clearCommands,
      notify, markNotificationRead, markAllNotificationsRead, clearNotifications, setDataset, loadDemoDataset, clearDataset, recordAnalysis,
      addReport, deleteReport, updateSettings, resetToDemo, clearEverything, removeDemoData,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): AppStore {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore must be used inside <AppStoreProvider>');
  return v;
}
