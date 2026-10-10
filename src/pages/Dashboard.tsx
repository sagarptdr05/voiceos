import { useMemo, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  Database,
  FileText,
  FolderKanban,
  FolderPlus,
  Info,
  ScanSearch,
  Sparkles,
  Workflow as WorkflowIcon,
  XCircle,
} from 'lucide-react';
import { useStore } from '../store/AppStore';
import { useRouter } from '../store/Router';
import { useCommandCenter } from '../store/CommandCenter';
import { Card, CardHeader, Badge, DemoBadge, EmptyState, Progress } from '../components/ui/primitives';
import { Button } from '../components/ui/Button';
import { StatCard } from '../components/StatCard';
import { MicButton } from '../components/layout/VoiceOrb';
import { ProjectFormModal } from '../components/projects/ProjectFormModal';
import { STATUS_META } from '../components/projects/meta';
import { AXIS, ChartTooltip, GRID } from '../components/charts/ChartTooltip';
import { ACTIVITY_COLORS, ACTIVITY_LABEL, dailyActivity, periodComparison, projectTotals, workflowHealth, WORKFLOW_STATUS_LABEL } from '../lib/metrics';
import { generateInsights } from '../lib/insights';
import { cn, fmtCompact, fmtNumber, pctChange, timeAgo } from '../lib/utils';
import type { ActivityType } from '../types';

const HERO_PROMPTS = ['Create a project called Nexus', 'Show high-risk transactions', 'Show analytics for the last seven days', 'Generate an activity report'];

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Working late' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

const CHART_TYPES: ActivityType[] = ['project', 'workflow', 'command', 'data', 'report'];

export default function Dashboard() {
  const store = useStore();
  const { projects, workflows, activity, analysisRuns, settings } = store;
  const { navigate } = useRouter();
  const { voice, run } = useCommandCenter();
  const [createOpen, setCreateOpen] = useState(false);

  const totals = useMemo(() => projectTotals(projects), [projects]);
  const health = useMemo(() => workflows.map((w) => workflowHealth(w)), [workflows]);
  const daily = useMemo(() => dailyActivity(activity, '30d').slice(-14), [activity]);
  const weekCmp = useMemo(() => periodComparison(activity, '7d'), [activity]);
  const insights = useMemo(() => generateInsights(store).slice(0, 4), [store]);
  const analyzed = analysisRuns.reduce((a, r) => a + r.rowCount, 0);
  const newProjects30 = projects.filter((p) => Date.now() - new Date(p.createdAt).getTime() < 30 * 86_400_000).length;
  const hasDemo = projects.some((p) => p.isDemo) || workflows.some((w) => w.isDemo) || store.dataset?.source === 'demo';
  const recentProjects = [...projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5);
  const listening = voice.state === 'listening' || voice.state === 'requesting';

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="card relative overflow-hidden">
        <div className="grid-bg pointer-events-none absolute inset-0 opacity-60 [mask-image:linear-gradient(to_left,black,transparent_70%)]" aria-hidden />
        <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-accent/[0.07] blur-3xl" aria-hidden />
        <div className="relative flex flex-col gap-6 p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="eyebrow">{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-[28px]">
              {greeting()}, {settings.userName}.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Your workspace. Your voice. Your command. Speak or type what you need — VOICEOS turns it into real actions across projects, workflows, data and reports.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {HERO_PROMPTS.map((p) => (
                <button
                  key={p}
                  onClick={() => void run(p)}
                  className="rounded-full border border-line-strong bg-surface-2/80 px-3 py-1.5 text-xs text-muted transition hover:border-accent/40 hover:text-fg"
                >
                  “{p}”
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-4 lg:flex-col lg:items-center lg:gap-3 lg:pr-4">
            <MicButton state={voice.state} supported={voice.supported} enabled={voice.enabled} onClick={voice.toggle} />
            <div className="lg:text-center">
              <p className="text-sm font-medium" aria-live="polite">
                {listening ? 'Listening…' : voice.state === 'processing' ? 'Processing…' : voice.supported ? (voice.enabled ? 'Tap to speak' : 'Voice is off') : 'Voice unavailable'}
              </p>
              <p className="mt-0.5 max-w-[220px] text-xs text-faint">
                {voice.supported
                  ? voice.enabled
                    ? 'or press Ctrl/⌘ + J. Typing always works too.'
                    : 'Enable it in Settings → Voice.'
                  : 'This browser has no speech recognition. Type commands in the bar below.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {hasDemo && (
        <div className="flex items-start gap-3 rounded-xl border border-dashed border-line-strong bg-surface/60 px-4 py-3 text-sm text-muted">
          <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden />
          <p className="flex-1">
            Items tagged <DemoBadge className="mx-0.5 align-middle" /> are synthetic demo records so every screen has something to show. Everything you create is stored separately in this browser.
          </p>
          <button onClick={() => navigate('/settings')} className="shrink-0 text-xs font-medium text-accent hover:underline">
            Manage data
          </button>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Total projects"
          value={fmtNumber(totals.total)}
          icon={<FolderKanban className="size-3.5" />}
          sub={`${totals.byStatus.active} active · ${newProjects30} new in 30d`}
          onClick={() => navigate('/projects')}
        />
        <StatCard
          label="Completed tasks"
          value={fmtNumber(totals.tasksCompleted)}
          icon={<CheckSquare className="size-3.5" />}
          sub={totals.tasksTotal ? `of ${fmtNumber(totals.tasksTotal)} (${Math.round((totals.tasksCompleted / totals.tasksTotal) * 100)}%)` : 'No tasks tracked'}
          onClick={() => navigate('/projects')}
        />
        <StatCard
          label="Workflows"
          value={fmtNumber(workflows.length)}
          icon={<WorkflowIcon className="size-3.5" />}
          sub={`${health.filter((h) => h.status === 'ready').length} ready · ${health.filter((h) => h.status === 'failing' || h.status === 'needs-attention').length} need attention`}
          onClick={() => navigate('/workflows')}
        />
        <StatCard
          label="Transactions analyzed"
          value={fmtCompact(analyzed)}
          icon={<ScanSearch className="size-3.5" />}
          sub={analysisRuns.length ? `${analysisRuns.length} analysis run${analysisRuns.length === 1 ? '' : 's'}` : 'Say “analyze the dataset”'}
          onClick={() => navigate('/data')}
        />
      </div>

      {/* Activity + insights */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Activity — last 14 days"
            subtitle={
              <>
                {weekCmp.current} events this week
                {weekCmp.previous !== null && (
                  <>
                    {' '}
                    ·{' '}
                    {(() => {
                      const d = pctChange(weekCmp.current, weekCmp.previous);
                      return d === null ? 'new activity' : `${d >= 0 ? '+' : ''}${Math.round(d * 100)}% vs previous week`;
                    })()}
                  </>
                )}
              </>
            }
            icon={<Activity className="size-4" />}
            action={
              <Button size="sm" variant="ghost" onClick={() => navigate('/analytics?range=30d')}>
                Analytics <ArrowRight className="size-3.5" />
              </Button>
            }
          />
          <div className="h-64 px-2 pb-4" role="img" aria-label={`Stacked activity chart for the last 14 days, ${daily.reduce((a, d) => a + d.total, 0)} events in total`}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={daily} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  {CHART_TYPES.map((t) => (
                    <linearGradient key={t} id={`g-${t}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={ACTIVITY_COLORS[t]} stopOpacity={0.35} />
                      <stop offset="100%" stopColor={ACTIVITY_COLORS[t]} stopOpacity={0.02} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid {...GRID} />
                <XAxis dataKey="label" {...AXIS} interval="preserveStartEnd" minTickGap={24} />
                <YAxis {...AXIS} allowDecimals={false} width={40} />
                <Tooltip content={<ChartTooltip />} />
                {CHART_TYPES.map((t) => (
                  <Area key={t} type="monotone" dataKey={t} name={ACTIVITY_LABEL[t]} stackId="1" stroke={ACTIVITY_COLORS[t]} strokeWidth={1.5} fill={`url(#g-${t})`} />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line px-[var(--pad)] py-3">
            {CHART_TYPES.map((t) => (
              <span key={t} className="flex items-center gap-1.5 text-xs text-muted">
                <span className="size-2 rounded-sm" style={{ background: ACTIVITY_COLORS[t] }} aria-hidden />
                {ACTIVITY_LABEL[t]}
              </span>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="AI insights" subtitle="Computed locally from your workspace" icon={<Sparkles className="size-4" />} />
          <ul className="space-y-1 px-3 pb-3">
            {insights.map((i) => {
              const Icon = i.tone === 'danger' ? XCircle : i.tone === 'warn' ? AlertTriangle : i.tone === 'ok' ? CheckCircle2 : Info;
              const color = { danger: 'text-danger', warn: 'text-warn', ok: 'text-ok', info: 'text-info' }[i.tone];
              return (
                <li key={i.id}>
                  <button
                    onClick={() => i.command && void run(i.command)}
                    disabled={!i.command}
                    className="flex w-full gap-3 rounded-xl p-2.5 text-left transition enabled:hover:bg-white/[0.03]"
                  >
                    <Icon className={cn('mt-0.5 size-4 shrink-0', color)} aria-hidden />
                    <span className="min-w-0">
                      <span className="block text-[13px] font-medium leading-snug">{i.title}</span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-muted">{i.detail}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      {/* Quick actions */}
      <section aria-labelledby="qa-title">
        <h2 id="qa-title" className="eyebrow mb-3">
          Quick actions
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {[
            { title: 'Create project', desc: 'Name, priority, status', icon: FolderPlus, onClick: () => setCreateOpen(true) },
            { title: 'Build workflow', desc: 'Visual node editor', icon: WorkflowIcon, onClick: () => navigate('/workflows/new') },
            { title: 'Analyze dataset', desc: store.dataset ? store.dataset.name : 'Upload a CSV', icon: Database, onClick: () => void run('Analyze the dataset') },
            { title: 'Generate report', desc: 'Print or save as PDF', icon: FileText, onClick: () => navigate('/reports') },
          ].map((a) => (
            <button key={a.title} onClick={a.onClick} className="card card-pad group text-left transition hover:-translate-y-0.5 hover:border-line-strong">
              <span className="grid size-9 place-items-center rounded-xl border border-line bg-surface-2 text-muted transition group-hover:border-accent/30 group-hover:text-accent">
                <a.icon className="size-4" aria-hidden />
              </span>
              <p className="mt-4 text-sm font-medium">{a.title}</p>
              <p className="mt-0.5 truncate text-xs text-faint">{a.desc}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Lists */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader
            title="Recent projects"
            action={
              <Button size="sm" variant="ghost" onClick={() => navigate('/projects')}>
                All <ArrowRight className="size-3.5" />
              </Button>
            }
          />
          {recentProjects.length === 0 ? (
            <EmptyState icon={<FolderKanban className="size-5" />} title="No projects yet" description="Say “create a project called Nexus”." action={<Button size="sm" variant="primary" onClick={() => setCreateOpen(true)}>New project</Button>} className="py-8" />
          ) : (
            <ul className="divide-y divide-line px-[var(--pad)] pb-2">
              {recentProjects.map((p) => (
                <li key={p.id}>
                  <button onClick={() => navigate(`/projects/${p.id}`)} className="group w-full py-3 text-left">
                    <div className="flex items-center gap-2">
                      <span className="flex-1 truncate text-sm font-medium group-hover:text-accent">{p.name}</span>
                      {p.isDemo && <DemoBadge />}
                      <Badge tone={STATUS_META[p.status].tone}>{STATUS_META[p.status].label}</Badge>
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <Progress value={p.progress} label={`${p.name} progress`} />
                      <span className="w-9 text-right text-xs tabular-nums text-faint">{p.progress}%</span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Workflow status"
            action={
              <Button size="sm" variant="ghost" onClick={() => navigate('/workflows')}>
                All <ArrowRight className="size-3.5" />
              </Button>
            }
          />
          {health.length === 0 ? (
            <EmptyState icon={<WorkflowIcon className="size-5" />} title="No workflows yet" description="Describe one: “create a workflow that validates incoming data…”" className="py-8" />
          ) : (
            <ul className="divide-y divide-line px-[var(--pad)] pb-2">
              {health.slice(0, 5).map((h) => (
                <li key={h.id}>
                  <button onClick={() => navigate(`/workflows/${h.id}`)} className="group flex w-full items-center gap-3 py-3 text-left">
                    <span
                      className={cn('size-2 shrink-0 rounded-full', h.status === 'ready' ? 'bg-ok' : h.status === 'draft' ? 'bg-faint' : h.status === 'failing' ? 'bg-danger' : 'bg-warn')}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium group-hover:text-accent">{h.name}</span>
                      <span className="block text-xs text-faint">
                        {WORKFLOW_STATUS_LABEL[h.status]} · {h.nodes} nodes · {h.lastRun ? `ran ${timeAgo(h.lastRun.startedAt)}` : 'never run'}
                      </span>
                    </span>
                    {h.isDemo && <DemoBadge />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Recent activity" subtitle="Across all modules" />
          <ol className="relative space-y-0 px-[var(--pad)] pb-4">
            {activity.slice(0, 7).map((e) => (
              <li key={e.id} className="relative flex gap-3 py-2">
                <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: ACTIVITY_COLORS[e.type] }} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] text-fg" title={e.message}>
                    {e.message}
                  </p>
                  <p className="text-[11px] text-faint">
                    {ACTIVITY_LABEL[e.type]} · {timeAgo(e.timestamp)}
                    {e.isDemo ? ' · demo' : ''}
                  </p>
                </div>
              </li>
            ))}
            {activity.length === 0 && <li className="py-6 text-center text-sm text-faint">No activity yet.</li>}
          </ol>
        </Card>
      </div>

      <ProjectFormModal open={createOpen} onClose={() => setCreateOpen(false)} onSaved={(p) => navigate(`/projects/${p.id}`)} />
    </div>
  );
}
