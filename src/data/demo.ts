// Deterministic, clearly-labeled synthetic demo data.
// Nothing here represents real people, merchants, or real-world fraud findings.
import type { ActivityEvent, ActivityType, Dataset, Project, Workflow, WorkflowRun } from '../types';
import { generateWorkflowFromText } from '../lib/workflow';
import { DAY_MS, seededRandom, uid } from '../lib/utils';

export const DEMO_DATASET_NAME = 'demo_transactions.csv (synthetic)';

const daysAgo = (now: number, d: number, rand: () => number) =>
  new Date(now - d * DAY_MS - Math.floor(rand() * DAY_MS * 0.9)).toISOString();

export function demoProjects(now = Date.now()): Project[] {
  const r = seededRandom(7);
  const base: Omit<Project, 'id' | 'createdAt' | 'updatedAt' | 'isDemo' | 'owner'>[] = [
    {
      name: 'Atlas Data Platform',
      description: 'Consolidate ingestion pipelines into a single governed data platform with lineage tracking.',
      status: 'active',
      priority: 'high',
      progress: 64,
      tasksTotal: 42,
      tasksCompleted: 27,
      tags: ['data', 'platform'],
    },
    {
      name: 'Sentinel Risk Engine',
      description: 'Score incoming transactions and route high-risk records for manual review.',
      status: 'active',
      priority: 'critical',
      progress: 38,
      tasksTotal: 30,
      tasksCompleted: 11,
      tags: ['risk', 'ml'],
    },
    {
      name: 'Orion Customer Portal',
      description: 'Self-service portal redesign with accessible components and usage analytics.',
      status: 'planning',
      priority: 'medium',
      progress: 12,
      tasksTotal: 25,
      tasksCompleted: 3,
      tags: ['frontend'],
    },
    {
      name: 'Helix Reporting Suite',
      description: 'Automated weekly executive reports generated from operational metrics.',
      status: 'completed',
      priority: 'medium',
      progress: 100,
      tasksTotal: 18,
      tasksCompleted: 18,
      tags: ['reporting'],
    },
    {
      name: 'Pulse Monitoring',
      description: 'Real-time health dashboards and alerting for core services.',
      status: 'on-hold',
      priority: 'low',
      progress: 45,
      tasksTotal: 20,
      tasksCompleted: 9,
      tags: ['ops'],
    },
    {
      name: 'Vector Search Pilot',
      description: 'Evaluate semantic search over the internal knowledge base.',
      status: 'active',
      priority: 'high',
      progress: 27,
      tasksTotal: 15,
      tasksCompleted: 4,
      tags: ['search', 'pilot'],
    },
  ];
  const created = [84, 61, 19, 120, 47, 9];
  const updated = [1, 0, 3, 22, 18, 2];
  return base.map((p, i) => ({
    ...p,
    id: `demo_project_${i + 1}`,
    owner: ['A. Rivera', 'J. Chen', 'M. Okafor', 'S. Patel', 'L. Novak', 'R. Silva'][i],
    createdAt: daysAgo(now, created[i], r),
    updatedAt: daysAgo(now, updated[i], r),
    isDemo: true,
  }));
}

function demoRuns(now: number, seed: number, count: number, failEvery: number): WorkflowRun[] {
  const r = seededRandom(seed);
  return Array.from({ length: count }, (_, i) => {
    const failed = (i + 1) % failEvery === 0;
    const recordsIn = 80 + Math.floor(r() * 40);
    return {
      id: `demo_run_${seed}_${i}`,
      startedAt: new Date(now - (i * 3 + 1) * DAY_MS - Math.floor(r() * DAY_MS * 0.5)).toISOString(),
      durationMs: 400 + Math.floor(r() * 1600),
      status: failed ? 'failed' : 'success',
      recordsIn,
      recordsOut: failed ? 0 : recordsIn - Math.floor(r() * 10),
      nodesExecuted: failed ? 3 : 7,
      message: failed ? 'Demo run: validation step reported a configuration error' : 'Demo run completed (simulated)',
      simulated: true,
    } satisfies WorkflowRun;
  });
}

export function demoWorkflows(now = Date.now()): Workflow[] {
  const a = generateWorkflowFromText(
    'Every day validate incoming transactions, route invalid records for review and notify the review team',
    'Daily transaction validation',
  );
  const b = generateWorkflowFromText(
    'When new transactions arrive, flag high risk transactions above 0.75, alert the risk team by email, and tag risk tier on the rest',
    'High-risk transaction screening',
  );
  return [
    {
      id: 'demo_workflow_1',
      name: a.name,
      description: a.description,
      nodes: a.nodes,
      edges: a.edges,
      source: 'template',
      runs: demoRuns(now, 11, 12, 6),
      createdAt: new Date(now - 40 * DAY_MS).toISOString(),
      updatedAt: new Date(now - 2 * DAY_MS).toISOString(),
      isDemo: true,
    },
    {
      id: 'demo_workflow_2',
      name: b.name,
      description: b.description,
      nodes: b.nodes,
      edges: b.edges,
      source: 'template',
      runs: demoRuns(now, 23, 8, 4),
      createdAt: new Date(now - 25 * DAY_MS).toISOString(),
      updatedAt: new Date(now - 1 * DAY_MS).toISOString(),
      isDemo: true,
    },
  ];
}

export function demoActivity(now = Date.now()): ActivityEvent[] {
  const r = seededRandom(42);
  const templates: { type: ActivityType; action: string; msgs: string[] }[] = [
    { type: 'project', action: 'updated', msgs: ['Updated progress on Atlas Data Platform', 'Closed 3 tasks in Sentinel Risk Engine', 'Edited Orion Customer Portal scope', 'Reprioritized Vector Search Pilot'] },
    { type: 'workflow', action: 'run', msgs: ['Ran Daily transaction validation (simulated)', 'Ran High-risk transaction screening (simulated)'] },
    { type: 'command', action: 'executed', msgs: ['Command: "show analytics for the last seven days"', 'Command: "show high-risk transactions"', 'Command: "open the data explorer"', 'Command: "show projects"'] },
    { type: 'data', action: 'analyzed', msgs: ['Analyzed demo transaction dataset', 'Reviewed flagged demo transactions'] },
    { type: 'report', action: 'generated', msgs: ['Generated weekly activity report', 'Generated project summary report'] },
  ];
  const events: ActivityEvent[] = [];
  for (let d = 89; d >= 0; d--) {
    const weekday = new Date(now - d * DAY_MS).getDay();
    const weekend = weekday === 0 || weekday === 6;
    // Gentle upward trend with weekly seasonality.
    const intensity = (weekend ? 1.2 : 3.2) + (90 - d) / 30;
    const n = Math.max(0, Math.round(intensity + (r() - 0.5) * 3));
    for (let i = 0; i < n; i++) {
      const tpick = r();
      const t = templates[tpick < 0.32 ? 0 : tpick < 0.52 ? 1 : tpick < 0.78 ? 2 : tpick < 0.92 ? 3 : 4];
      events.push({
        id: `demo_evt_${d}_${i}`,
        type: t.type,
        action: t.action,
        message: t.msgs[Math.floor(r() * t.msgs.length)],
        timestamp: new Date(now - d * DAY_MS - Math.floor(r() * DAY_MS * 0.6)).toISOString(),
        isDemo: true,
      });
    }
  }
  return events.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

const MERCHANTS: [string, string][] = [
  ['Northwind Grocers', 'grocery'],
  ['Bluepeak Electronics', 'electronics'],
  ['Cobalt Air', 'travel'],
  ['Lumen Streaming', 'digital'],
  ['Harbor Fuel', 'fuel'],
  ['Juniper Pharmacy', 'health'],
  ['Quartz Jewelers', 'luxury'],
  ['Pixel Arcade', 'digital'],
  ['Summit Outdoor', 'retail'],
  ['Crescent Hotels', 'travel'],
  ['Atlas Wire Transfer', 'transfer'],
  ['Maple Cafe', 'dining'],
];
const COUNTRIES = ['US', 'US', 'US', 'GB', 'DE', 'CA', 'IN', 'BR', 'NG', 'SG'];
const CHANNELS = ['card_present', 'online', 'online', 'mobile', 'card_present'];

/** 600 synthetic transactions with intentional data-quality issues for demonstration. */
export function demoTransactions(now = Date.now()): Dataset {
  const r = seededRandom(2024);
  const rows: Record<string, string>[] = [];
  const N = 600;
  for (let i = 0; i < N; i++) {
    const [merchant, category] = MERCHANTS[Math.floor(r() * MERCHANTS.length)];
    const country = COUNTRIES[Math.floor(r() * COUNTRIES.length)];
    const channel = CHANNELS[Math.floor(r() * CHANNELS.length)];
    const baseAmt =
      category === 'luxury' || category === 'transfer' ? 400 + r() * 4600 : category === 'travel' ? 150 + r() * 1400 : 5 + r() * 220;
    const amount = Math.round(baseAmt * 100) / 100;
    // Synthetic risk model: larger amounts, cross-border, online, night-time & certain categories raise risk.
    const hour = Math.floor(r() * 24);
    let risk = 0.08 + r() * 0.3;
    if (amount > 1500) risk += 0.22;
    if (country !== 'US') risk += 0.12;
    if (channel === 'online') risk += 0.08;
    if (hour < 5) risk += 0.12;
    if (category === 'transfer' || category === 'luxury') risk += 0.15;
    risk = Math.min(0.99, Math.max(0.01, risk + (r() - 0.5) * 0.12));
    const ts = new Date(now - Math.floor(r() * 30) * DAY_MS);
    ts.setHours(hour, Math.floor(r() * 60), Math.floor(r() * 60), 0);
    let riskStr = risk.toFixed(3);
    // Inject a small number of quality issues so the explorer has something to find.
    const q = r();
    if (q < 0.015) riskStr = '';
    else if (q < 0.022) riskStr = 'n/a';
    else if (q < 0.026) riskStr = '1.7';
    let amountStr = amount.toFixed(2);
    if (r() < 0.01) amountStr = '';
    const status = risk >= 0.75 ? (r() < 0.6 ? 'held' : 'approved') : r() < 0.03 ? 'declined' : 'approved';
    rows.push({
      transaction_id: `TXN-${String(100000 + i)}`,
      timestamp: ts.toISOString().slice(0, 19).replace('T', ' '),
      customer_id: `CUST-${String(1000 + Math.floor(r() * 180))}`,
      merchant,
      category,
      amount: amountStr,
      currency: 'USD',
      country: r() < 0.008 ? '' : country,
      channel,
      risk_score: riskStr,
      status,
    });
  }
  const columns = Object.keys(rows[0]);
  return {
    name: DEMO_DATASET_NAME,
    source: 'demo',
    columns,
    rows,
    loadedAt: new Date(now).toISOString(),
    sizeBytes: rows.reduce((a, row) => a + Object.values(row).join(',').length + 1, 0),
    warnings: [],
  };
}

export function welcomeEvent(): ActivityEvent {
  return {
    id: uid('evt'),
    type: 'system',
    action: 'initialized',
    message: 'VOICEOS workspace initialized with demo data',
    timestamp: new Date().toISOString(),
    isDemo: true,
  };
}
