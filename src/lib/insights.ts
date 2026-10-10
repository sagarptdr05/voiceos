// Deterministic "AI-style" insights computed from real application state. No model, no network.
import type { ActivityEvent, AnalysisRun, Dataset, Project, Workflow } from '../types';
import { periodComparison, workflowHealth } from './metrics';
import { findRiskColumn, summarizeRisk } from './risk';
import { DAY_MS, fmtPct } from './utils';

export interface Insight {
  id: string;
  tone: 'info' | 'ok' | 'warn' | 'danger';
  title: string;
  detail: string;
  command?: string; // suggested follow-up command
}

interface Inputs {
  projects: Project[];
  workflows: Workflow[];
  activity: ActivityEvent[];
  dataset: Dataset | null;
  analysisRuns: AnalysisRun[];
}

export function generateInsights({ projects, workflows, activity, dataset }: Inputs, now = new Date()): Insight[] {
  const out: Insight[] = [];

  // Activity trend (7d vs previous 7d)
  const { current, previous } = periodComparison(activity, '7d', undefined, now);
  if (previous !== null && previous > 0) {
    const delta = (current - previous) / previous;
    if (Math.abs(delta) >= 0.1)
      out.push({
        id: 'activity-trend',
        tone: delta > 0 ? 'ok' : 'warn',
        title: `Activity ${delta > 0 ? 'up' : 'down'} ${fmtPct(Math.abs(delta))} week over week`,
        detail: `${current} events in the last 7 days vs ${previous} in the 7 days before.`,
        command: 'Show analytics for the last seven days',
      });
  }

  // At-risk projects: high/critical priority, active, low progress
  const atRisk = projects.filter((p) => (p.priority === 'high' || p.priority === 'critical') && p.status !== 'completed' && p.progress < 40);
  if (atRisk.length)
    out.push({
      id: 'projects-at-risk',
      tone: 'warn',
      title: `${atRisk.length} high-priority project${atRisk.length > 1 ? 's' : ''} below 40% progress`,
      detail: atRisk.slice(0, 3).map((p) => `${p.name} (${p.progress}%)`).join(', '),
      command: 'Show active projects',
    });

  // Stale projects
  const stale = projects.filter((p) => p.status === 'active' && now.getTime() - new Date(p.updatedAt).getTime() > 14 * DAY_MS);
  if (stale.length)
    out.push({
      id: 'stale',
      tone: 'info',
      title: `${stale.length} active project${stale.length > 1 ? 's have' : ' has'} no updates in 14+ days`,
      detail: stale.slice(0, 3).map((p) => p.name).join(', '),
    });

  // Workflow health
  const health = workflows.map((w) => workflowHealth(w));
  const failing = health.filter((h) => h.status === 'failing');
  const broken = health.filter((h) => h.status === 'needs-attention');
  if (failing.length)
    out.push({
      id: 'wf-failing',
      tone: 'danger',
      title: `${failing.length} workflow${failing.length > 1 ? 's' : ''} failed on the last simulated run`,
      detail: failing.map((h) => h.name).join(', '),
      command: `Run workflow ${failing[0].name}`,
    });
  if (broken.length)
    out.push({
      id: 'wf-broken',
      tone: 'warn',
      title: `${broken.length} workflow${broken.length > 1 ? 's have' : ' has'} validation errors`,
      detail: broken.map((h) => `${h.name} (${h.errors} error${h.errors > 1 ? 's' : ''})`).join(', '),
      command: 'Go to workflows',
    });
  const rated = health.filter((h) => h.successRate !== null);
  if (rated.length && !failing.length) {
    const avg = rated.reduce((a, h) => a + (h.successRate ?? 0), 0) / rated.length;
    out.push({
      id: 'wf-rate',
      tone: avg >= 0.9 ? 'ok' : 'info',
      title: `Workflow simulations succeed ${fmtPct(avg)} of the time`,
      detail: `Across ${rated.reduce((a, h) => a + h.runs, 0)} recorded simulated runs.`,
    });
  }

  // Dataset risk
  if (dataset) {
    const col = findRiskColumn(dataset.columns);
    if (col && dataset.rows.length) {
      const s = summarizeRisk(dataset.rows, col);
      const share = s.high / s.total;
      out.push({
        id: 'risk',
        tone: share >= 0.1 ? 'danger' : share > 0 ? 'warn' : 'ok',
        title: `${s.high.toLocaleString()} high-risk record${s.high === 1 ? '' : 's'} (${fmtPct(share, 1)}) in ${dataset.source === 'demo' ? 'the synthetic demo dataset' : `"${dataset.name}"`}`,
        detail: `Scores ≥ 0.75. ${s.medium.toLocaleString()} medium, ${s.invalid} missing/invalid scores.${dataset.source === 'demo' ? ' Synthetic data — not real findings.' : ''}`,
        command: 'Show high-risk transactions',
      });
    } else if (!col) {
      out.push({
        id: 'no-risk',
        tone: 'info',
        title: 'Active dataset has no risk_score column',
        detail: 'Risk analysis activates automatically when a risk_score column is present.',
        command: 'Open the data explorer',
      });
    }
  } else {
    out.push({
      id: 'no-data',
      tone: 'info',
      title: 'No dataset loaded',
      detail: 'Upload a CSV or load the synthetic demo dataset to unlock data insights.',
      command: 'Load the demo dataset',
    });
  }

  if (!projects.length)
    out.push({ id: 'no-projects', tone: 'info', title: 'No projects yet', detail: 'Create one by voice or text.', command: 'Create a project called Nexus' });

  return out;
}
