import type { ActivityEvent, ActivityType, Project, RangeKey, Workflow } from '../types';
import { DAY_MS, RANGE_DAYS, dayKey, inRange, startOfDay } from './utils';
import { validateWorkflowGraph } from './workflow';

export const ACTIVITY_TYPES: ActivityType[] = ['project', 'workflow', 'command', 'data', 'report', 'system'];
export const ACTIVITY_COLORS: Record<ActivityType, string> = {
  project: '#4fd1b5',
  workflow: '#a78bfa',
  command: '#6aa7ff',
  data: '#f5b454',
  report: '#f472b6',
  system: '#64748b',
};
export const ACTIVITY_LABEL: Record<ActivityType, string> = {
  project: 'Projects',
  workflow: 'Workflows',
  command: 'Commands',
  data: 'Data',
  report: 'Reports',
  system: 'System',
};

export type DailyPoint = { date: string; label: string; total: number } & Record<ActivityType, number>;

/** Daily activity counts. For "all", spans from the earliest event (capped at 180 days). */
export function dailyActivity(events: ActivityEvent[], range: RangeKey, types?: ActivityType[], now = new Date()): DailyPoint[] {
  let days = RANGE_DAYS[range];
  if (days === null) {
    const earliest = events.reduce((m, e) => Math.min(m, new Date(e.timestamp).getTime()), now.getTime());
    days = Math.min(180, Math.max(7, Math.ceil((startOfDay(now).getTime() - startOfDay(new Date(earliest)).getTime()) / DAY_MS) + 1));
  }
  const today = startOfDay(now).getTime();
  const points = new Map<string, DailyPoint>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today - i * DAY_MS);
    const p = { date: dayKey(d), label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), total: 0 } as DailyPoint;
    for (const t of ACTIVITY_TYPES) p[t] = 0;
    points.set(p.date, p);
  }
  for (const e of events) {
    if (types && !types.includes(e.type)) continue;
    const p = points.get(dayKey(e.timestamp));
    if (!p) continue;
    p[e.type]++;
    p.total++;
  }
  return [...points.values()];
}

/** Events in the current window and the window immediately before it. */
export function periodComparison(events: ActivityEvent[], range: RangeKey, types?: ActivityType[], now = new Date()) {
  const days = RANGE_DAYS[range];
  const filtered = types ? events.filter((e) => types.includes(e.type)) : events;
  const current = filtered.filter((e) => inRange(e.timestamp, range, now)).length;
  if (days === null) return { current, previous: null as number | null };
  const end = startOfDay(now).getTime() + DAY_MS - days * DAY_MS;
  const start = end - days * DAY_MS;
  const previous = filtered.filter((e) => {
    const t = new Date(e.timestamp).getTime();
    return t >= start && t < end;
  }).length;
  return { current, previous };
}

export function projectTotals(projects: Project[]) {
  const by = { planning: 0, active: 0, 'on-hold': 0, completed: 0 };
  const pri = { low: 0, medium: 0, high: 0, critical: 0 };
  let tasksCompleted = 0;
  let tasksTotal = 0;
  let progressSum = 0;
  for (const p of projects) {
    by[p.status]++;
    pri[p.priority]++;
    tasksCompleted += p.tasksCompleted;
    tasksTotal += p.tasksTotal;
    progressSum += p.progress;
  }
  return {
    total: projects.length,
    byStatus: by,
    byPriority: pri,
    tasksCompleted,
    tasksTotal,
    avgProgress: projects.length ? progressSum / projects.length : 0,
  };
}

export interface WorkflowHealth {
  id: string;
  name: string;
  nodes: number;
  errors: number;
  warnings: number;
  runs: number;
  runsInRange: number;
  successRate: number | null;
  lastRun: Workflow['runs'][number] | null;
  status: 'ready' | 'needs-attention' | 'failing' | 'draft';
  isDemo: boolean;
}

export function workflowHealth(wf: Workflow, range: RangeKey = 'all'): WorkflowHealth {
  const issues = validateWorkflowGraph(wf.nodes, wf.edges);
  const errors = issues.filter((i) => i.severity === 'error').length;
  const warnings = issues.length - errors;
  const runs = wf.runs.filter((r) => inRange(r.startedAt, range));
  const ok = runs.filter((r) => r.status === 'success').length;
  const lastRun = wf.runs[0] ?? null;
  const status: WorkflowHealth['status'] =
    errors > 0 ? 'needs-attention' : lastRun?.status === 'failed' ? 'failing' : wf.runs.length === 0 ? 'draft' : 'ready';
  return {
    id: wf.id,
    name: wf.name,
    nodes: wf.nodes.length,
    errors,
    warnings,
    runs: wf.runs.length,
    runsInRange: runs.length,
    successRate: runs.length ? ok / runs.length : null,
    lastRun,
    status,
    isDemo: wf.isDemo,
  };
}

export const WORKFLOW_STATUS_LABEL: Record<WorkflowHealth['status'], string> = {
  ready: 'Ready',
  'needs-attention': 'Needs attention',
  failing: 'Last run failed',
  draft: 'Never run',
};
