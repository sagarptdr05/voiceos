import { useMemo, useState } from 'react';
import { Copy, Play, Plus, Sparkles, Trash2, Workflow as WorkflowIcon } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { useRouter } from '../store/Router';
import { useConfirm } from '../store/Confirm';
import { useToast } from '../store/Toasts';
import { useCommandCenter } from '../store/CommandCenter';
import { Badge, Card, DemoBadge, EmptyState, PageHeader } from '../components/ui/primitives';
import { Button } from '../components/ui/Button';
import { workflowHealth, WORKFLOW_STATUS_LABEL } from '../lib/metrics';
import { NODE_SPECS } from '../lib/nodeCatalog';
import { cn, fmtPct, timeAgo, uid } from '../lib/utils';
import type { Workflow } from '../types';

const TEMPLATES = [
  'Create a workflow that validates incoming data and routes invalid records for review',
  'Create a workflow that flags high risk transactions above 0.8 and alerts the risk team by email',
  'Create a workflow that runs every day, cleans records and stores them in a report',
];

export default function Workflows() {
  const { workflows, deleteWorkflow, saveWorkflow } = useStore();
  const { navigate } = useRouter();
  const confirm = useConfirm();
  const toast = useToast();
  const { run } = useCommandCenter();
  const [prompt, setPrompt] = useState('');
  const health = useMemo(() => new Map(workflows.map((w) => [w.id, workflowHealth(w)])), [workflows]);

  const remove = async (w: Workflow) => {
    const yes = await confirm({
      title: 'Delete workflow?',
      description: <><span className="text-fg">“{w.name}”</span> and its run history will be permanently removed.</>,
      confirmLabel: 'Delete workflow',
      tone: 'danger',
    });
    if (!yes) return;
    const r = deleteWorkflow(w.id);
    if (r.ok) toast.success(`Deleted "${w.name}"`);
    else toast.error('Could not delete', r.error);
  };

  const duplicate = (w: Workflow) => {
    const idMap = new Map(w.nodes.map((n) => [n.id, uid('n')]));
    const now = new Date().toISOString();
    let name = `${w.name} (copy)`;
    let i = 2;
    while (workflows.some((x) => x.name === name)) name = `${w.name} (copy ${i++})`;
    const copy: Workflow = {
      ...w,
      id: uid('wf'),
      name,
      nodes: w.nodes.map((n) => ({ ...n, id: idMap.get(n.id)!, data: { ...n.data, config: { ...n.data.config } } })),
      edges: w.edges.map((e) => ({ ...e, id: uid('e'), source: idMap.get(e.source)!, target: idMap.get(e.target)! })),
      runs: [],
      source: 'manual',
      createdAt: now,
      updatedAt: now,
      isDemo: false,
    };
    saveWorkflow(copy);
    toast.success(`Duplicated as "${name}"`);
  };

  const generate = async (text: string) => {
    const t = text.trim();
    if (!t) return;
    const full = /^(create|build|make|generate|design)\b/i.test(t) ? t : `Create a workflow that ${t}`;
    const r = await run(full);
    if (r.ok) setPrompt('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workflows"
        description="Visual automations that run as local simulations. Describe one in plain language or build it node by node."
        actions={
          <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => navigate('/workflows/new')}>
            Blank workflow
          </Button>
        }
      />

      <Card className="card-pad">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-accent" aria-hidden />
          <h2 className="text-sm font-semibold">Generate from a description</h2>
        </div>
        <p className="mt-1 text-xs text-muted">Generates real, editable nodes and connections — trigger, input, validation, conditional routing, notifications and outputs.</p>
        <form
          className="mt-3 flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            void generate(prompt);
          }}
        >
          <label htmlFor="wf-prompt" className="sr-only">Workflow description</label>
          <input id="wf-prompt" value={prompt} onChange={(e) => setPrompt(e.target.value)} className="input flex-1" placeholder="validates incoming data and routes invalid records for review" />
          <Button type="submit" variant="primary" disabled={!prompt.trim()}>Generate workflow</Button>
        </form>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {TEMPLATES.map((t) => (
            <button key={t} onClick={() => void generate(t)} className="rounded-full border border-line-strong bg-surface-2 px-2.5 py-1 text-left text-xs text-muted transition hover:border-accent/40 hover:text-fg">
              {t.replace(/^Create a workflow that /, '')}
            </button>
          ))}
        </div>
      </Card>

      {workflows.length === 0 ? (
        <Card>
          <EmptyState
            icon={<WorkflowIcon className="size-5" />}
            title="No workflows yet"
            description="Generate one above, or start from a blank canvas."
            action={<Button variant="primary" onClick={() => navigate('/workflows/new')}>Open the builder</Button>}
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {workflows.map((w) => {
            const h = health.get(w.id)!;
            const dot = h.status === 'ready' ? 'bg-ok' : h.status === 'draft' ? 'bg-faint' : h.status === 'failing' ? 'bg-danger' : 'bg-warn';
            const kinds = [...new Set(w.nodes.map((n) => n.data.kind))];
            return (
              <Card key={w.id} as="article" className="flex flex-col transition hover:border-line-strong">
                <a href={`#/workflows/${w.id}`} className="block flex-1 p-[var(--pad)]">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-medium leading-snug">{w.name}</h2>
                    {w.isDemo && <DemoBadge />}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">{w.description || 'No description'}</p>
                  <div className="mt-4 flex flex-wrap gap-1">
                    {kinds.map((k) => (
                      <span key={k} className="inline-flex items-center gap-1 rounded-md border border-line bg-surface-2 px-1.5 py-0.5 text-[10.5px] text-muted">
                        <span className="size-1.5 rounded-full" style={{ background: NODE_SPECS[k].color }} aria-hidden />
                        {NODE_SPECS[k].title}
                      </span>
                    ))}
                  </div>
                  <dl className="mt-4 grid grid-cols-3 gap-2 text-xs">
                    <div><dt className="text-faint">Nodes</dt><dd className="font-medium tabular-nums">{h.nodes}</dd></div>
                    <div><dt className="text-faint">Runs</dt><dd className="font-medium tabular-nums">{h.runs}</dd></div>
                    <div><dt className="text-faint">Success</dt><dd className="font-medium tabular-nums">{h.successRate === null ? '—' : fmtPct(h.successRate)}</dd></div>
                  </dl>
                </a>
                <div className="flex items-center gap-2 border-t border-line px-[var(--pad)] py-2.5">
                  <span className={cn('size-2 rounded-full', dot)} aria-hidden />
                  <span className="flex-1 truncate text-xs text-muted">
                    {WORKFLOW_STATUS_LABEL[h.status]}
                    {h.errors > 0 && <Badge tone="warn" className="ml-2">{h.errors} error{h.errors > 1 ? 's' : ''}</Badge>}
                    <span className="text-faint"> · {h.lastRun ? `ran ${timeAgo(h.lastRun.startedAt)}` : `edited ${timeAgo(w.updatedAt)}`}</span>
                  </span>
                  <Button size="icon-sm" variant="ghost" aria-label={`Run ${w.name}`} title="Run simulation" onClick={() => navigate(`/workflows/${w.id}?autorun=${Date.now()}`)} disabled={h.errors > 0}>
                    <Play className="size-3.5" />
                  </Button>
                  <Button size="icon-sm" variant="ghost" aria-label={`Duplicate ${w.name}`} title="Duplicate" onClick={() => duplicate(w)}>
                    <Copy className="size-3.5" />
                  </Button>
                  <Button size="icon-sm" variant="ghost" aria-label={`Delete ${w.name}`} title="Delete" className="hover:!text-danger" onClick={() => void remove(w)}>
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
