// Builds structured reports from current application state.
import type { ActivityEvent, AnalysisRun, Dataset, Project, RangeKey, Report, ReportSection, ReportType, Workflow } from '../types';
import { ACTIVITY_LABEL, ACTIVITY_TYPES, periodComparison, projectTotals, workflowHealth, WORKFLOW_STATUS_LABEL } from './metrics';
import { findRiskColumn, parseRiskScore, classifyRisk, summarizeRisk } from './risk';
import { profileDataset, qualitySummary } from './dataProfile';
import { RANGE_LABEL, fmtDate, fmtDateTime, fmtNumber, fmtPct, inRange, uid } from './utils';

export const REPORT_META: Record<ReportType, { title: string; description: string }> = {
  executive: { title: 'Executive Summary', description: 'Projects, workflows, activity, and data risk in one document.' },
  projects: { title: 'Project Summary', description: 'Status, priority, progress and task completion for every project.' },
  workflows: { title: 'Workflow Inventory', description: 'Every workflow with validation status and simulated run history.' },
  activity: { title: 'Activity Report', description: 'Workspace activity by type and day for the selected range.' },
  risk: { title: 'Transaction Risk Analysis', description: 'Risk tiers, flagged records and patterns in the active dataset.' },
  'data-quality': { title: 'Dataset Quality Report', description: 'Column types, missing values, and data-quality findings.' },
};

interface Inputs {
  projects: Project[];
  workflows: Workflow[];
  activity: ActivityEvent[];
  dataset: Dataset | null;
  analysisRuns: AnalysisRun[];
}

function projectSections(projects: Project[]): ReportSection[] {
  const t = projectTotals(projects);
  if (!projects.length) return [{ heading: 'Projects', text: ['There are no projects in this workspace.'] }];
  return [
    {
      heading: 'Project overview',
      metrics: [
        { label: 'Total projects', value: fmtNumber(t.total) },
        { label: 'Active', value: fmtNumber(t.byStatus.active) },
        { label: 'Completed', value: fmtNumber(t.byStatus.completed) },
        { label: 'Average progress', value: `${t.avgProgress.toFixed(0)}%` },
        { label: 'Tasks completed', value: `${fmtNumber(t.tasksCompleted)} / ${fmtNumber(t.tasksTotal)}` },
      ],
      text: [
        `${t.byPriority.critical + t.byPriority.high} project(s) are high or critical priority; ${t.byStatus['on-hold']} on hold; ${t.byStatus.planning} in planning.`,
      ],
    },
    {
      heading: 'All projects',
      table: {
        columns: ['Project', 'Status', 'Priority', 'Progress', 'Tasks', 'Updated', 'Data'],
        rows: [...projects]
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((p) => [p.name, p.status, p.priority, `${p.progress}%`, `${p.tasksCompleted}/${p.tasksTotal}`, fmtDate(p.updatedAt), p.isDemo ? 'Demo' : 'User']),
      },
    },
  ];
}

function workflowSections(workflows: Workflow[], range: RangeKey): ReportSection[] {
  if (!workflows.length) return [{ heading: 'Workflows', text: ['There are no workflows in this workspace.'] }];
  const health = workflows.map((w) => workflowHealth(w, range));
  const runs = health.reduce((a, h) => a + h.runsInRange, 0);
  const rated = health.filter((h) => h.successRate !== null);
  return [
    {
      heading: 'Workflow overview',
      metrics: [
        { label: 'Workflows', value: fmtNumber(workflows.length) },
        { label: 'Ready', value: fmtNumber(health.filter((h) => h.status === 'ready').length) },
        { label: 'Need attention', value: fmtNumber(health.filter((h) => h.status === 'needs-attention' || h.status === 'failing').length) },
        { label: `Simulated runs (${RANGE_LABEL[range].toLowerCase()})`, value: fmtNumber(runs) },
        {
          label: 'Avg. success rate',
          value: rated.length ? fmtPct(rated.reduce((a, h) => a + (h.successRate ?? 0), 0) / rated.length) : '—',
        },
      ],
      text: ['All workflow runs are local simulations; no external systems were contacted.'],
    },
    {
      heading: 'Workflow inventory',
      table: {
        columns: ['Workflow', 'Nodes', 'Status', 'Errors', 'Runs', 'Success', 'Last run', 'Data'],
        rows: health.map((h) => [
          h.name,
          h.nodes,
          WORKFLOW_STATUS_LABEL[h.status],
          h.errors,
          h.runsInRange,
          h.successRate === null ? '—' : fmtPct(h.successRate),
          h.lastRun ? `${fmtDateTime(h.lastRun.startedAt)} (${h.lastRun.status})` : 'Never',
          h.isDemo ? 'Demo' : 'User',
        ]),
      },
    },
  ];
}

function activitySections(activity: ActivityEvent[], range: RangeKey): ReportSection[] {
  const inR = activity.filter((e) => inRange(e.timestamp, range));
  const { current, previous } = periodComparison(activity, range);
  const byType = ACTIVITY_TYPES.map((t) => [ACTIVITY_LABEL[t], inR.filter((e) => e.type === t).length] as [string, number]).filter(([, n]) => n > 0);
  const days = new Map<string, number>();
  for (const e of inR) {
    const k = fmtDate(e.timestamp);
    days.set(k, (days.get(k) ?? 0) + 1);
  }
  const busiest = [...days.entries()].sort((a, b) => b[1] - a[1])[0];
  const demoShare = inR.length ? inR.filter((e) => e.isDemo).length / inR.length : 0;
  return [
    {
      heading: 'Activity overview',
      metrics: [
        { label: 'Events', value: fmtNumber(current) },
        { label: 'Previous period', value: previous === null ? 'n/a' : fmtNumber(previous) },
        { label: 'Change', value: previous ? `${current >= previous ? '+' : ''}${fmtPct((current - previous) / previous)}` : '—' },
        { label: 'Busiest day', value: busiest ? `${busiest[0]} (${busiest[1]})` : '—' },
      ],
      text: demoShare > 0 ? [`${fmtPct(demoShare)} of events in this period are seeded demo activity.`] : undefined,
    },
    {
      heading: 'Events by type',
      table: { columns: ['Type', 'Events', 'Share'], rows: byType.map(([t, n]) => [t, n, fmtPct(n / Math.max(1, inR.length))]) },
    },
    {
      heading: 'Most recent events',
      table: {
        columns: ['When', 'Type', 'Event'],
        rows: inR.slice(0, 25).map((e) => [fmtDateTime(e.timestamp), ACTIVITY_LABEL[e.type], `${e.message}${e.isDemo ? ' (demo)' : ''}`]),
      },
    },
  ];
}

function riskSections(dataset: Dataset | null): ReportSection[] {
  if (!dataset) return [{ heading: 'Transaction risk', text: ['No dataset is loaded. Upload a CSV or load the demo dataset in the Data Explorer.'] }];
  const col = findRiskColumn(dataset.columns);
  if (!col)
    return [{ heading: 'Transaction risk', text: [`The active dataset "${dataset.name}" has no risk_score column, so risk analysis is unavailable.`] }];
  const s = summarizeRisk(dataset.rows, col);
  const amountCol = dataset.columns.find((c) => /^amount$/i.test(c));
  const catCol = dataset.columns.find((c) => /^(category|merchant_category|type)$/i.test(c));
  const idCol = dataset.columns.find((c) => /(transaction_?id|^id$)/i.test(c)) ?? dataset.columns[0];

  const flagged = dataset.rows
    .map((r) => ({ r, score: parseRiskScore(r[col]) }))
    .filter((x) => x.score !== null && x.score >= 0.75)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

  const sections: ReportSection[] = [
    {
      heading: 'Risk distribution',
      metrics: [
        { label: 'Records', value: fmtNumber(s.total) },
        { label: 'High (≥ 0.75)', value: `${fmtNumber(s.high)} (${fmtPct(s.high / Math.max(1, s.total), 1)})` },
        { label: 'Medium (0.50–0.75)', value: `${fmtNumber(s.medium)} (${fmtPct(s.medium / Math.max(1, s.total), 1)})` },
        { label: 'Lower (< 0.50)', value: `${fmtNumber(s.low)} (${fmtPct(s.low / Math.max(1, s.total), 1)})` },
        { label: 'Missing / invalid', value: fmtNumber(s.invalid) },
        { label: 'Mean score', value: s.mean === null ? '—' : s.mean.toFixed(3) },
      ],
      text: [
        dataset.source === 'demo'
          ? 'Source: synthetic demo dataset. These figures illustrate the analysis only and are not real-world fraud findings.'
          : `Source: uploaded file "${dataset.name}", processed locally in the browser.`,
        'Risk tiers use fixed thresholds: high ≥ 0.75, medium 0.50–0.75, lower < 0.50. Missing or non-numeric scores are reported separately and never guessed.',
      ],
    },
  ];

  if (catCol) {
    const groups = new Map<string, { n: number; high: number }>();
    for (const r of dataset.rows) {
      const k = r[catCol] || '(blank)';
      const g = groups.get(k) ?? { n: 0, high: 0 };
      g.n++;
      if (classifyRisk(parseRiskScore(r[col])) === 'high') g.high++;
      groups.set(k, g);
    }
    sections.push({
      heading: `High-risk share by ${catCol}`,
      table: {
        columns: [catCol, 'Records', 'High risk', 'High-risk share'],
        rows: [...groups.entries()]
          .sort((a, b) => b[1].high / b[1].n - a[1].high / a[1].n)
          .map(([k, g]) => [k, g.n, g.high, fmtPct(g.high / g.n, 1)]),
      },
    });
  }

  sections.push({
    heading: `Top flagged records (${Math.min(25, flagged.length)} of ${flagged.length})`,
    table: {
      columns: [idCol, ...(amountCol ? [amountCol] : []), ...(catCol ? [catCol] : []), col],
      rows: flagged.slice(0, 25).map(({ r, score }) => [r[idCol], ...(amountCol ? [r[amountCol]] : []), ...(catCol ? [r[catCol]] : []), (score ?? 0).toFixed(3)]),
    },
  });
  return sections;
}

function qualitySections(dataset: Dataset | null): ReportSection[] {
  if (!dataset) return [{ heading: 'Dataset quality', text: ['No dataset is loaded.'] }];
  const profiles = profileDataset(dataset.columns, dataset.rows);
  const q = qualitySummary(dataset.columns, dataset.rows, profiles);
  return [
    {
      heading: 'Dataset overview',
      metrics: [
        { label: 'Dataset', value: dataset.name },
        { label: 'Rows', value: fmtNumber(dataset.rows.length) },
        { label: 'Columns', value: fmtNumber(dataset.columns.length) },
        { label: 'Completeness', value: fmtPct(q.completeness, 1) },
        { label: 'Missing cells', value: fmtNumber(q.missingCells) },
        { label: 'Type mismatches', value: fmtNumber(q.invalidCells) },
        { label: 'Duplicate rows', value: fmtNumber(q.duplicateRows) },
      ],
      text: [...q.insights, ...dataset.warnings.map((w) => `Parser note: ${w}`)],
    },
    {
      heading: 'Column profiles',
      table: {
        columns: ['Column', 'Type', 'Missing', 'Invalid', 'Unique', 'Min', 'Max', 'Mean'],
        rows: profiles.map((p) => [
          p.name,
          p.type,
          p.missing,
          p.invalid,
          p.unique,
          p.min === undefined ? '—' : +p.min.toFixed(3),
          p.max === undefined ? '—' : +p.max.toFixed(3),
          p.mean === undefined ? '—' : +p.mean.toFixed(3),
        ]),
      },
    },
  ];
}

export function buildReport(type: ReportType, range: RangeKey, input: Inputs): Report {
  const meta = REPORT_META[type];
  let sections: ReportSection[] = [];
  let demo = false;
  const datasetDemo = input.dataset?.source === 'demo';
  switch (type) {
    case 'projects':
      sections = projectSections(input.projects);
      demo = input.projects.some((p) => p.isDemo);
      break;
    case 'workflows':
      sections = workflowSections(input.workflows, range);
      demo = input.workflows.some((w) => w.isDemo);
      break;
    case 'activity':
      sections = activitySections(input.activity, range);
      demo = input.activity.some((e) => e.isDemo && inRange(e.timestamp, range));
      break;
    case 'risk':
      sections = riskSections(input.dataset);
      demo = datasetDemo;
      break;
    case 'data-quality':
      sections = qualitySections(input.dataset);
      demo = datasetDemo;
      break;
    case 'executive': {
      const p = projectSections(input.projects);
      const w = workflowSections(input.workflows, range);
      const a = activitySections(input.activity, range);
      const r = riskSections(input.dataset);
      sections = [p[0], w[0], a[0], r[0], ...(p[1] ? [p[1]] : []), ...(w[1] ? [w[1]] : [])];
      demo = input.projects.some((x) => x.isDemo) || input.workflows.some((x) => x.isDemo) || datasetDemo;
      break;
    }
  }
  return {
    id: uid('rpt'),
    type,
    title: meta.title,
    subtitle: meta.description,
    rangeLabel: type === 'projects' || type === 'risk' || type === 'data-quality' ? 'Current state' : RANGE_LABEL[range],
    generatedAt: new Date().toISOString(),
    containsDemoData: demo,
    sections,
  };
}

export function reportToMarkdown(r: Report): string {
  const lines = [`# ${r.title}`, '', `_${r.subtitle}_`, '', `- Generated: ${fmtDateTime(r.generatedAt)}`, `- Period: ${r.rangeLabel}`];
  if (r.containsDemoData) lines.push('- Note: includes clearly-labeled synthetic demo data');
  lines.push('');
  const cell = (v: string | number) => String(v).replace(/\|/g, '\\|');
  for (const s of r.sections) {
    lines.push(`## ${s.heading}`, '');
    if (s.metrics) {
      for (const m of s.metrics) lines.push(`- **${m.label}:** ${m.value}`);
      lines.push('');
    }
    if (s.text) {
      for (const t of s.text) lines.push(t, '');
    }
    if (s.table && s.table.rows.length) {
      lines.push(`| ${s.table.columns.map(cell).join(' | ')} |`, `| ${s.table.columns.map(() => '---').join(' | ')} |`);
      for (const row of s.table.rows) lines.push(`| ${row.map(cell).join(' | ')} |`);
      lines.push('');
    }
  }
  lines.push('---', 'Generated locally by VOICEOS.');
  return lines.join('\n');
}
