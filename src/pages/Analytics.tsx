import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, BarChart3, FolderKanban, Mic, Workflow as WorkflowIcon } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { useRouter } from '../store/Router';
import { Card, CardHeader, DemoBadge, EmptyState, PageHeader, Segmented } from '../components/ui/primitives';
import { StatCard } from '../components/StatCard';
import { AXIS, ChartTooltip, GRID } from '../components/charts/ChartTooltip';
import { PRIORITY_META, STATUS_META } from '../components/projects/meta';
import { ACTIVITY_COLORS, ACTIVITY_LABEL, ACTIVITY_TYPES, dailyActivity, periodComparison, projectTotals, workflowHealth } from '../lib/metrics';
import { findRiskColumn, parseRiskScore, classifyRisk, RISK_COLOR, RISK_LABEL, summarizeRisk, type RiskTier } from '../lib/risk';
import { DAY_MS, RANGE_DAYS, RANGE_LABEL, fmtNumber, fmtPct, inRange, pctChange } from '../lib/utils';
import type { ActivityType, Priority, ProjectStatus, RangeKey } from '../types';

type Category = 'all' | 'project' | 'workflow' | 'command' | 'data' | 'report';
const CATEGORIES: { value: Category; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'project', label: 'Projects' },
  { value: 'workflow', label: 'Workflows' },
  { value: 'command', label: 'Commands' },
  { value: 'data', label: 'Data' },
  { value: 'report', label: 'Reports' },
];
const RANGES: { value: RangeKey; label: string }[] = [
  { value: '7d', label: '7D' },
  { value: '30d', label: '30D' },
  { value: '90d', label: '90D' },
  { value: 'all', label: 'All' },
];

function inPrevWindow(iso: string, range: RangeKey) {
  const days = RANGE_DAYS[range];
  if (days === null) return false;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const end = now.getTime() + DAY_MS - days * DAY_MS;
  const t = new Date(iso).getTime();
  return t >= end - days * DAY_MS && t < end;
}

export default function Analytics() {
  const { activity, projects, workflows, commands, dataset } = useStore();
  const { query, setQuery } = useRouter();
  const rangeParam = query.get('range') as RangeKey | null;
  const range: RangeKey = rangeParam && rangeParam in RANGE_DAYS ? rangeParam : '30d';
  const catParam = query.get('category') as Category | null;
  const category: Category = catParam && CATEGORIES.some((c) => c.value === catParam) ? catParam : 'all';
  const types: ActivityType[] | undefined = category === 'all' ? undefined : [category];
  const show = (c: Category) => category === 'all' || category === c;

  const daily = useMemo(() => dailyActivity(activity, range, types), [activity, range, category]);
  const cmp = useMemo(() => periodComparison(activity, range, types), [activity, range, category]);

  const projectsCreated = projects.filter((p) => inRange(p.createdAt, range)).length;
  const projectsPrev = projects.filter((p) => inPrevWindow(p.createdAt, range)).length;
  const totals = useMemo(() => projectTotals(projects), [projects]);

  const wfHealth = useMemo(() => workflows.map((w) => workflowHealth(w, range)), [workflows, range]);
  const wfRuns = workflows.flatMap((w) => w.runs.filter((r) => inRange(r.startedAt, range)));
  const wfSuccess = wfRuns.filter((r) => r.status === 'success').length;
  const wfPerf = wfHealth.map((h) => {
    const wf = workflows.find((w) => w.id === h.id)!;
    const runs = wf.runs.filter((r) => inRange(r.startedAt, range));
    return {
      name: h.name.length > 22 ? `${h.name.slice(0, 21)}…` : h.name,
      Succeeded: runs.filter((r) => r.status === 'success').length,
      Failed: runs.filter((r) => r.status === 'failed').length,
    };
  });

  const cmdInRange = commands.filter((c) => inRange(c.timestamp, range));
  const cmdOk = cmdInRange.filter((c) => c.success).length;
  const cmdVoice = cmdInRange.filter((c) => c.source === 'voice').length;
  const intents = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of cmdInRange) m.set(c.intent, (m.get(c.intent) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([intent, count]) => ({ intent: intent.replace(/_/g, ' '), count }));
  }, [cmdInRange]);

  const statusData = (Object.keys(STATUS_META) as ProjectStatus[]).map((s) => ({ name: STATUS_META[s].label, value: totals.byStatus[s], fill: STATUS_META[s].color }));
  const priorityData = (Object.keys(PRIORITY_META) as Priority[]).map((p) => {
    const list = projects.filter((x) => x.priority === p);
    return {
      name: PRIORITY_META[p].label,
      Projects: list.length,
      'Avg progress': list.length ? Math.round(list.reduce((a, x) => a + x.progress, 0) / list.length) : 0,
      fill: PRIORITY_META[p].color,
    };
  });

  // Risk: if the dataset has a timestamp column, the date range filter applies to transactions too.
  const risk = useMemo(() => {
    if (!dataset) return null;
    const col = findRiskColumn(dataset.columns);
    if (!col) return null;
    const timeCol = dataset.columns.find((c) => /^(timestamp|date|datetime|transaction_date|created_at|time)$/i.test(c));
    const rows = timeCol
      ? dataset.rows.filter((r) => {
          const ms = Date.parse((r[timeCol] ?? '').replace(' ', 'T'));
          return !Number.isNaN(ms) && inRange(new Date(ms).toISOString(), range);
        })
      : dataset.rows;
    const s = summarizeRisk(rows, col);
    const catCol = dataset.columns.find((c) => /^(category|merchant_category|type)$/i.test(c));
    let byCat: { name: string; High: number; Medium: number; Lower: number }[] = [];
    if (catCol) {
      const m = new Map<string, { High: number; Medium: number; Lower: number }>();
      for (const r of rows) {
        const k = r[catCol] || '(blank)';
        const g = m.get(k) ?? { High: 0, Medium: 0, Lower: 0 };
        const tier = classifyRisk(parseRiskScore(r[col]));
        if (tier === 'high') g.High++;
        else if (tier === 'medium') g.Medium++;
        else if (tier === 'low') g.Lower++;
        m.set(k, g);
      }
      byCat = [...m.entries()].map(([name, g]) => ({ name, ...g })).sort((a, b) => b.High - a.High);
    }
    return { col, s, timeCol: timeCol ?? null, byCat, filteredRows: rows.length };
  }, [dataset, range]);

  const tierData = risk
    ? (['high', 'medium', 'low', 'invalid'] as RiskTier[]).map((t) => ({ name: RISK_LABEL[t], value: risk.s[t], fill: RISK_COLOR[t] })).filter((d) => d.value > 0)
    : [];

  const delta = cmp.previous === null ? undefined : pctChange(cmp.current, cmp.previous);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description={`${RANGE_LABEL[range]} · ${category === 'all' ? 'all categories' : CATEGORIES.find((c) => c.value === category)?.label}. Charts are computed from workspace state; seeded demo records are included and labeled.`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Segmented label="Date range" value={range} onChange={(v) => setQuery({ range: v === '30d' ? null : v })} options={RANGES} />
          </div>
        }
      />
      <div className="-mt-2 max-w-full overflow-x-auto">
        <Segmented label="Category" value={category} onChange={(v) => setQuery({ category: v === 'all' ? null : v })} options={CATEGORIES} />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label={category === 'all' ? 'Events' : `${CATEGORIES.find((c) => c.value === category)?.label} events`} value={fmtNumber(cmp.current)} icon={<Activity className="size-3.5" />} delta={delta} deltaLabel=" vs prev." sub={range === 'all' ? 'all recorded events' : undefined} />
        <StatCard label="Projects created" value={fmtNumber(projectsCreated)} icon={<FolderKanban className="size-3.5" />} delta={range === 'all' ? undefined : pctChange(projectsCreated, projectsPrev)} deltaLabel=" vs prev." sub={`${totals.total} total`} />
        <StatCard label="Workflow runs (simulated)" value={fmtNumber(wfRuns.length)} icon={<WorkflowIcon className="size-3.5" />} sub={wfRuns.length ? `${fmtPct(wfSuccess / wfRuns.length)} succeeded` : 'No runs in range'} />
        <StatCard label="Commands executed" value={fmtNumber(cmdInRange.length)} icon={<Mic className="size-3.5" />} sub={cmdInRange.length ? `${fmtPct(cmdOk / cmdInRange.length)} completed · ${cmdVoice} by voice` : 'Your own commands only'} />
      </div>

      <Card>
        <CardHeader title="Activity trend" subtitle={`Events per day, stacked by type · ${RANGE_LABEL[range]}`} icon={<BarChart3 className="size-4" />} />
        <div className="h-72 px-2 pb-4" role="img" aria-label={`Activity trend chart, ${cmp.current} events`}>
          {cmp.current === 0 ? (
            <EmptyState title="No activity in this range" description="Try a wider range or another category." className="h-full py-0" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={daily} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid {...GRID} />
                <XAxis dataKey="label" {...AXIS} minTickGap={28} />
                <YAxis {...AXIS} allowDecimals={false} width={40} />
                <Tooltip content={<ChartTooltip />} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
                {(types ?? ACTIVITY_TYPES).map((t) => (
                  <Area key={t} type="monotone" dataKey={t} name={ACTIVITY_LABEL[t]} stackId="a" stroke={ACTIVITY_COLORS[t]} fill={ACTIVITY_COLORS[t]} fillOpacity={0.18} strokeWidth={1.5} />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </Card>

      {show('project') && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader title="Projects by status" subtitle={`${totals.total} projects · avg progress ${Math.round(totals.avgProgress)}%`} />
            <div className="flex h-64 items-center px-2 pb-4">
              {totals.total === 0 ? (
                <EmptyState title="No projects" className="w-full" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={statusData.filter((d) => d.value)} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="85%" paddingAngle={2} stroke="var(--surface)" strokeWidth={2}>
                      {statusData.filter((d) => d.value).map((d) => <Cell key={d.name} fill={d.fill} />)}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                    <Legend layout="vertical" align="right" verticalAlign="middle" iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>
          <Card>
            <CardHeader title="Projects by priority" subtitle="Count and average progress" />
            <div className="h-64 px-2 pb-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={priorityData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid {...GRID} />
                  <XAxis dataKey="name" {...AXIS} />
                  <YAxis yAxisId="l" {...AXIS} allowDecimals={false} width={40} />
                  <YAxis yAxisId="r" orientation="right" {...AXIS} domain={[0, 100]} width={36} tickFormatter={(v) => `${v}%`} />
                  <Tooltip content={<ChartTooltip />} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                  <Bar yAxisId="l" dataKey="Projects" radius={[4, 4, 0, 0]} maxBarSize={36}>
                    {priorityData.map((d) => <Cell key={d.name} fill={d.fill} />)}
                  </Bar>
                  <Bar yAxisId="r" dataKey="Avg progress" fill="var(--line-strong)" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {(show('workflow') || show('command')) && (
        <div className="grid gap-4 lg:grid-cols-2">
          {show('workflow') && (
            <Card className={category === 'workflow' ? 'lg:col-span-2' : ''}>
              <CardHeader title="Workflow performance" subtitle={`Simulated runs per workflow · ${RANGE_LABEL[range]}`} icon={<WorkflowIcon className="size-4" />} />
              <div className="h-64 px-2 pb-4">
                {wfRuns.length === 0 ? (
                  <EmptyState title="No workflow runs in this range" description="Run a workflow from the builder, or say “run workflow …”." className="h-full py-0" />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={wfPerf} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
                      <CartesianGrid {...GRID} horizontal={false} vertical />
                      <XAxis type="number" {...AXIS} allowDecimals={false} />
                      <YAxis type="category" dataKey="name" {...AXIS} width={150} />
                      <Tooltip content={<ChartTooltip />} />
                      <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="Succeeded" stackId="r" fill="#4ade80" maxBarSize={20} />
                      <Bar dataKey="Failed" stackId="r" fill="#f87171" radius={[0, 4, 4, 0]} maxBarSize={20} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </Card>
          )}
          {show('command') && (
            <Card className={category === 'command' ? 'lg:col-span-2' : ''}>
              <CardHeader title="Command usage" subtitle={`Top intents · ${cmdInRange.length} commands`} icon={<Mic className="size-4" />} />
              <div className="h-64 px-2 pb-4">
                {intents.length === 0 ? (
                  <EmptyState title="No commands in this range" description="Commands you type or speak are tracked here." className="h-full py-0" />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={intents} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                      <CartesianGrid {...GRID} />
                      <XAxis dataKey="intent" {...AXIS} interval={0} tick={{ fill: 'var(--faint)', fontSize: 10 }} />
                      <YAxis {...AXIS} allowDecimals={false} width={40} />
                      <Tooltip content={<ChartTooltip />} />
                      <Bar dataKey="count" name="Commands" fill="#6aa7ff" radius={[4, 4, 0, 0]} maxBarSize={32} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </Card>
          )}
        </div>
      )}

      {show('data') && (
        <div className="grid gap-4 lg:grid-cols-5">
          <Card className="lg:col-span-2">
            <CardHeader
              title={
                <span className="flex items-center gap-2">
                  Transaction risk distribution {dataset?.source === 'demo' && <DemoBadge />}
                </span>
              }
              subtitle={
                !dataset
                  ? 'No dataset loaded'
                  : risk
                    ? `${fmtNumber(risk.filteredRows)} transactions${risk.timeCol ? ` in range (by ${risk.timeCol})` : ' (no date column — not range-filtered)'}`
                    : 'Dataset has no risk_score column'
              }
            />
            <div className="h-64 px-2 pb-4">
              {tierData.length === 0 ? (
                <EmptyState title={dataset ? 'No risk scores in range' : 'No dataset loaded'} description="Load or upload a CSV with a risk_score column in the Data Explorer." className="h-full py-0" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={tierData} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="85%" paddingAngle={2} stroke="var(--surface)" strokeWidth={2}>
                      {tierData.map((d) => <Cell key={d.name} fill={d.fill} />)}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                    <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>
          <Card className="lg:col-span-3">
            <CardHeader title="Risk tier by category" subtitle="High ≥ 0.75 · Medium 0.50–0.75 · Lower < 0.50" />
            <div className="h-64 px-2 pb-4">
              {!risk || risk.byCat.length === 0 ? (
                <EmptyState title="No category column available" className="h-full py-0" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={risk.byCat} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid {...GRID} />
                    <XAxis dataKey="name" {...AXIS} interval={0} tick={{ fill: 'var(--faint)', fontSize: 10 }} />
                    <YAxis {...AXIS} allowDecimals={false} width={40} />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="High" stackId="t" fill={RISK_COLOR.high} maxBarSize={28} />
                    <Bar dataKey="Medium" stackId="t" fill={RISK_COLOR.medium} maxBarSize={28} />
                    <Bar dataKey="Lower" stackId="t" fill={RISK_COLOR.low} radius={[4, 4, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>
        </div>
      )}

      {show('report') && category === 'report' && (
        <Card>
          <CardHeader title="Reports generated" subtitle={RANGE_LABEL[range]} />
          <p className="px-[var(--pad)] pb-[var(--pad)] text-sm text-muted">
            {cmp.current} report event{cmp.current === 1 ? '' : 's'} in this range. Open Reports to generate or print a new one.
          </p>
        </Card>
      )}
    </div>
  );
}
