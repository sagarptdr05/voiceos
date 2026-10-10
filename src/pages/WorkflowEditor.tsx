import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addEdge,
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
  type NodeTypes,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  FolderOpen,
  Info,
  Loader2,
  Maximize2,
  Play,
  Plus,
  Save,
  Trash2,
  Workflow as WorkflowIcon,
  X,
  XCircle,
} from 'lucide-react';
import { useStore } from '../store/AppStore';
import { useRouter } from '../store/Router';
import { useConfirm } from '../store/Confirm';
import { useToast } from '../store/Toasts';
import { Button } from '../components/ui/Button';
import { Badge, DemoBadge, EmptyState, Field } from '../components/ui/primitives';
import { FlowNode, NODE_ICONS } from '../components/workflow/FlowNode';
import { NODE_ORDER, NODE_SPECS, isFieldActive } from '../lib/nodeCatalog';
import { makeNode, simulateWorkflow, validateWorkflowGraph, type SimResult } from '../lib/workflow';
import { demoTransactions } from '../data/demo';
import { cn, fmtDateTime, timeAgo, uid } from '../lib/utils';
import type { NodeKind, Workflow, WorkflowEdge, WorkflowNode, WorkflowNodeData } from '../types';

type FNode = Node<WorkflowNodeData, 'voiceNode'>;
const nodeTypes: NodeTypes = { voiceNode: FlowNode };

const edgeStyle = (e: WorkflowEdge | Connection): Partial<Edge> => {
  const h = e.sourceHandle;
  const color = h === 'true' ? '#4ade80' : h === 'false' ? '#f87171' : undefined;
  return {
    type: 'smoothstep',
    markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16, color: color ?? '#5b6370' },
    style: color ? { stroke: color, strokeOpacity: 0.75 } : undefined,
    label: h === 'true' || h === 'false' ? h : undefined,
    labelStyle: { fontSize: 10, fill: color },
    labelBgPadding: [4, 2] as [number, number],
    labelBgBorderRadius: 4,
  };
};

const toFlowEdges = (edges: WorkflowEdge[]): Edge[] =>
  edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    sourceHandle: e.sourceHandle ?? 'out',
    targetHandle: e.targetHandle ?? null,
    ...edgeStyle(e),
  }));

const fromFlowEdges = (edges: Edge[]): WorkflowEdge[] =>
  edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    sourceHandle: e.sourceHandle ?? 'out',
    targetHandle: e.targetHandle ?? null,
    label: e.sourceHandle === 'true' || e.sourceHandle === 'false' ? e.sourceHandle : undefined,
  }));

const cleanNodes = (nodes: FNode[]): WorkflowNode[] =>
  nodes.map((n) => ({
    id: n.id,
    type: 'voiceNode',
    position: { x: Math.round(n.position.x), y: Math.round(n.position.y) },
    data: { kind: n.data.kind, label: n.data.label, config: { ...n.data.config }, status: 'idle' },
  }));

function blankWorkflow(): Workflow {
  const now = new Date().toISOString();
  return {
    id: uid('wf'),
    name: 'Untitled workflow',
    description: '',
    nodes: [makeNode('trigger', { x: 0, y: 0 })],
    edges: [],
    source: 'manual',
    runs: [],
    createdAt: now,
    updatedAt: now,
    isDemo: false,
  };
}

// ---------------------------------------------------------------------------

function Editor({ initial, isNew }: { initial: Workflow; isNew: boolean }) {
  const store = useStore();
  const { navigate, query, setQuery } = useRouter();
  const confirm = useConfirm();
  const toast = useToast();
  const rf = useReactFlow();
  const wrapper = useRef<HTMLDivElement>(null);

  const [name, setName] = useState(initial.name);
  const [description, setDescription] = useState(initial.description);
  const [nodes, setNodes, onNodesChange] = useNodesState<FNode>(initial.nodes as FNode[]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(toFlowEdges(initial.edges));
  const [dirty, setDirty] = useState(isNew);
  const [saved, setSaved] = useState(!isNew);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<SimResult | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [mobilePanel, setMobilePanel] = useState<'inspector' | 'none'>('none');
  const runTimers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const wfId = initial.id;
  const live = store.workflows.find((w) => w.id === wfId);

  const issues = useMemo(() => validateWorkflowGraph(cleanNodes(nodes), fromFlowEdges(edges)), [nodes, edges]);
  const errors = issues.filter((i) => i.severity === 'error');
  const issuesByNode = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const i of issues) if (i.nodeId) m.set(i.nodeId, [...(m.get(i.nodeId) ?? []), i.message]);
    return m;
  }, [issues]);

  // Surface per-node validation hints on the canvas (only while idle). Returns the same array when nothing changed.
  useEffect(() => {
    if (running) return;
    setNodes((ns) => {
      let changed = false;
      const next = ns.map((n) => {
        if (n.data.status && n.data.status !== 'idle') return n; // keep run results until next edit
        const msg = issuesByNode.get(n.id)?.join(' ');
        if (n.data.statusDetail === msg) return n;
        changed = true;
        return { ...n, data: { ...n.data, statusDetail: msg } };
      });
      return changed ? next : ns;
    });
  }, [issuesByNode, running, setNodes]);

  useEffect(() => () => runTimers.current.forEach(clearTimeout), []);

  const markDirty = useCallback(() => {
    setDirty(true);
    setResult(null);
    setNodes((ns) => (ns.some((n) => n.data.status && n.data.status !== 'idle') ? ns.map((n) => ({ ...n, data: { ...n.data, status: 'idle', statusDetail: undefined } })) : ns));
  }, [setNodes]);

  // ---- graph editing --------------------------------------------------
  const onConnect = useCallback(
    (c: Connection) => {
      if (c.source === c.target) return;
      setEdges((es) => {
        if (es.some((e) => e.source === c.source && e.target === c.target && (e.sourceHandle ?? 'out') === (c.sourceHandle ?? 'out'))) return es;
        return addEdge({ ...c, id: uid('e'), ...edgeStyle(c) }, es);
      });
      markDirty();
    },
    [setEdges, markDirty],
  );

  const isValidConnection = useCallback(
    (c: Connection | Edge) => {
      if (c.source === c.target) return false;
      const target = nodes.find((n) => n.id === c.target);
      return !!target && NODE_SPECS[target.data.kind].hasInput;
    },
    [nodes],
  );

  const addNode = useCallback(
    (kind: NodeKind, position?: { x: number; y: number }) => {
      let pos = position;
      if (!pos) {
        const rect = wrapper.current?.getBoundingClientRect();
        pos = rect
          ? rf.screenToFlowPosition({ x: rect.left + rect.width / 2 - 110, y: rect.top + rect.height / 2 - 40 })
          : { x: 0, y: 0 };
        // nudge so repeated adds don't stack perfectly
        pos = { x: pos.x + (nodes.length % 4) * 24, y: pos.y + (nodes.length % 4) * 24 };
      }
      const n = makeNode(kind, pos) as FNode;
      setNodes((ns) => [...ns.map((x) => ({ ...x, selected: false })), { ...n, selected: true }]);
      setSelectedId(n.id);
      setSelectedEdgeId(null);
      markDirty();
      setMobilePanel('inspector');
    },
    [rf, nodes.length, setNodes, markDirty],
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const kind = e.dataTransfer.getData('application/voiceos-node') as NodeKind;
      if (!kind || !NODE_SPECS[kind]) return;
      addNode(kind, rf.screenToFlowPosition({ x: e.clientX - 110, y: e.clientY - 30 }));
    },
    [addNode, rf],
  );

  const updateNodeData = useCallback(
    (id: string, patch: Partial<WorkflowNodeData>) => {
      setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch, config: { ...n.data.config, ...(patch.config ?? {}) } } } : n)));
      markDirty();
    },
    [setNodes, markDirty],
  );

  const deleteNode = useCallback(
    (id: string) => {
      setNodes((ns) => ns.filter((n) => n.id !== id));
      setEdges((es) => es.filter((e) => e.source !== id && e.target !== id));
      setSelectedId(null);
      markDirty();
    },
    [setNodes, setEdges, markDirty],
  );

  const deleteEdge = useCallback(
    (id: string) => {
      setEdges((es) => es.filter((e) => e.id !== id));
      setSelectedEdgeId(null);
      markDirty();
    },
    [setEdges, markDirty],
  );

  // ---- persistence ------------------------------------------------------
  const save = useCallback((opts?: { thenRun?: boolean }): Workflow | null => {
    const n = name.trim();
    if (!n) {
      setNameError('Give the workflow a name.');
      return null;
    }
    if (n.length > 80) {
      setNameError('Keep the name under 80 characters.');
      return null;
    }
    if (store.workflows.some((w) => w.id !== wfId && w.name.toLowerCase() === n.toLowerCase())) {
      setNameError('Another workflow already uses this name.');
      return null;
    }
    setNameError(null);
    const base = live ?? initial;
    const wf: Workflow = {
      ...base,
      name: n,
      description: description.trim(),
      nodes: cleanNodes(nodes),
      edges: fromFlowEdges(edges),
      runs: live?.runs ?? [],
      isDemo: false, // once edited and saved, it's the user's record
    };
    const savedWf = store.saveWorkflow(wf);
    setDirty(false);
    setSaved(true);
    if (isNew) navigate(`/workflows/${savedWf.id}${opts?.thenRun ? `?autorun=${Date.now()}` : ''}`, { replace: true });
    return savedWf;
  }, [name, description, nodes, edges, store, wfId, live, initial, isNew, navigate]);

  const onSave = () => {
    const w = save();
    if (w) toast.success('Workflow saved', errors.length ? `Saved as draft with ${errors.length} validation error${errors.length > 1 ? 's' : ''}.` : `${w.nodes.length} nodes, ${w.edges.length} connections.`);
  };

  const onDelete = async () => {
    if (!saved) {
      navigate('/workflows');
      return;
    }
    const yes = await confirm({
      title: 'Delete workflow?',
      description: <><span className="text-fg">“{name}”</span> and its run history will be permanently removed.</>,
      confirmLabel: 'Delete workflow',
      tone: 'danger',
    });
    if (!yes) return;
    const r = store.deleteWorkflow(wfId);
    if (r.ok) {
      setDirty(false);
      toast.success(`Deleted "${r.value.name}"`);
      navigate('/workflows');
    } else toast.error('Could not delete', r.error);
  };

  const openOther = async (id: string) => {
    if (id === wfId) return;
    if (dirty) {
      const yes = await confirm({ title: 'Discard unsaved changes?', description: 'You have unsaved edits to this workflow.', confirmLabel: 'Discard and open', tone: 'danger' });
      if (!yes) return;
    }
    navigate(`/workflows/${id}`);
  };

  // Warn before closing the tab with unsaved edits.
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  // ---- simulation -----------------------------------------------------------
  const getRecords = useCallback(
    (source: string, limit: number) => {
      if (source === 'demo-transactions') return demoTransactions().rows.slice(0, limit);
      return (store.dataset?.rows ?? []).slice(0, limit);
    },
    [store.dataset],
  );

  const runSimulation = useCallback(() => {
    if (running) return;
    if (errors.length) {
      toast.error(`Fix ${errors.length} validation error${errors.length > 1 ? 's' : ''} before running`, errors[0].message);
      return;
    }
    if (isNew) {
      // Saving a new workflow remounts the editor at its permanent URL, which then auto-runs.
      if (!save({ thenRun: true })) toast.error('Save the workflow before running', 'A name is required.');
      return;
    }
    const savedWf = dirty || !saved ? save() : live ?? null;
    if (!savedWf) {
      toast.error('Save the workflow before running', 'A name is required.');
      return;
    }
    const started = performance.now();
    const res = simulateWorkflow({ nodes: savedWf.nodes, edges: savedWf.edges }, getRecords);
    setRunning(true);
    setResult(null);
    runTimers.current.forEach(clearTimeout);
    runTimers.current = [];
    setNodes((ns) => ns.map((n) => ({ ...n, data: { ...n.data, status: 'idle', statusDetail: undefined } })));
    setEdges((es) => es.map((e) => ({ ...e, animated: true })));

    const STEP = 380;
    res.steps.forEach((s, i) => {
      runTimers.current.push(
        setTimeout(() => setNodes((ns) => ns.map((n) => (n.id === s.nodeId ? { ...n, data: { ...n.data, status: 'running', statusDetail: 'Running…' } } : n))), i * STEP),
        setTimeout(
          () => setNodes((ns) => ns.map((n) => (n.id === s.nodeId ? { ...n, data: { ...n.data, status: s.status, statusDetail: s.detail } } : n))),
          i * STEP + STEP * 0.8,
        ),
      );
    });
    runTimers.current.push(
      setTimeout(() => {
        setRunning(false);
        setResult(res);
        setEdges((es) => es.map((e) => ({ ...e, animated: false })));
        store.recordWorkflowRun(savedWf.id, {
          id: uid('run'),
          startedAt: new Date().toISOString(),
          durationMs: Math.round(performance.now() - started),
          status: res.ok ? 'success' : 'failed',
          recordsIn: res.recordsIn,
          recordsOut: res.recordsOut,
          nodesExecuted: res.steps.filter((s) => s.status !== 'skipped').length,
          message: res.message,
          simulated: true,
        });
        for (const n of res.notifications.filter((x) => !x.simulated))
          store.notify({ title: `${savedWf.name}: ${n.recipient}`, body: n.message, level: 'info', href: `#/workflows/${savedWf.id}` });
        if (res.ok) toast.success('Simulation complete', res.message);
        else toast.error('Simulation failed', res.message);
      }, Math.max(1, res.steps.length) * STEP + 200),
    );
  }, [running, errors, isNew, dirty, saved, save, live, getRecords, setNodes, setEdges, store, toast]);

  // Auto-run when opened via "run workflow …"
  const autorun = query.get('autorun');
  const autoRan = useRef<string | null>(null);
  useEffect(() => {
    if (!autorun || autoRan.current === autorun) return;
    autoRan.current = autorun;
    setQuery({ autorun: null });
    const t = setTimeout(() => runSimulation(), 450);
    return () => clearTimeout(t);
  }, [autorun, runSimulation, setQuery]);

  const selected = nodes.find((n) => n.id === selectedId) ?? null;
  const selectedEdge = edges.find((e) => e.id === selectedEdgeId) ?? null;
  const savedWorkflows = store.workflows;

  // ---- render -----------------------------------------------------------
  const inspector = (
    <div className="flex h-full flex-col">
      {selected ? (
        <NodeInspector
          key={selected.id}
          node={selected}
          issues={issuesByNode.get(selected.id) ?? []}
          onChange={(p) => updateNodeData(selected.id, p)}
          onDelete={() => deleteNode(selected.id)}
          onClose={() => {
            setSelectedId(null);
            setNodes((ns) => ns.map((n) => ({ ...n, selected: false })));
          }}
        />
      ) : selectedEdge ? (
        <div className="p-4">
          <p className="eyebrow">Connection</p>
          <p className="mt-2 text-sm">
            {nodes.find((n) => n.id === selectedEdge.source)?.data.label} → {nodes.find((n) => n.id === selectedEdge.target)?.data.label}
          </p>
          {selectedEdge.sourceHandle && selectedEdge.sourceHandle !== 'out' && <Badge className="mt-2" tone={selectedEdge.sourceHandle === 'true' ? 'ok' : 'danger'}>{selectedEdge.sourceHandle} branch</Badge>}
          <Button variant="outline" size="sm" className="mt-4 text-danger" icon={<Trash2 className="size-3.5" />} onClick={() => deleteEdge(selectedEdge.id)}>
            Delete connection
          </Button>
        </div>
      ) : (
        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          <Field label="Workflow name" htmlFor="wf-name" error={nameError ?? undefined}>
            <input id="wf-name" className="input" value={name} aria-invalid={!!nameError} onChange={(e) => { setName(e.target.value); setDirty(true); setNameError(null); }} />
          </Field>
          <Field label="Description" htmlFor="wf-desc">
            <textarea id="wf-desc" className="input min-h-16 resize-y" value={description} onChange={(e) => { setDescription(e.target.value); setDirty(true); }} placeholder="What does this workflow do?" />
          </Field>
          <section>
            <p className="eyebrow mb-2">Validation</p>
            {issues.length === 0 ? (
              <p className="flex items-center gap-2 text-sm text-ok"><CheckCircle2 className="size-4" /> Ready to run</p>
            ) : (
              <ul className="space-y-1.5">
                {issues.map((i, k) => (
                  <li key={k}>
                    <button
                      disabled={!i.nodeId}
                      onClick={() => {
                        if (!i.nodeId) return;
                        setSelectedId(i.nodeId);
                        const n = nodes.find((x) => x.id === i.nodeId);
                        if (n) rf.setCenter(n.position.x + 110, n.position.y + 40, { zoom: 1.1, duration: 300 });
                      }}
                      className="flex w-full gap-2 rounded-lg p-1.5 text-left text-xs enabled:hover:bg-white/[0.03]"
                    >
                      {i.severity === 'error' ? <XCircle className="mt-0.5 size-3.5 shrink-0 text-danger" aria-label="Error" /> : <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warn" aria-label="Warning" />}
                      <span className="text-muted">{i.message}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {result && <RunResult result={result} onClose={() => setResult(null)} />}
          <section>
            <p className="eyebrow mb-2">Run history</p>
            {!live || live.runs.length === 0 ? (
              <p className="text-xs text-faint">No runs yet.</p>
            ) : (
              <ul className="space-y-1">
                {live.runs.slice(0, 8).map((r) => (
                  <li key={r.id} className="flex items-center gap-2 text-xs" title={r.message}>
                    {r.status === 'success' ? <CheckCircle2 className="size-3.5 text-ok" aria-label="Succeeded" /> : <XCircle className="size-3.5 text-danger" aria-label="Failed" />}
                    <span className="flex-1 truncate text-muted">{r.recordsIn} in → {r.recordsOut} out</span>
                    <span className="text-faint">{timeAgo(r.startedAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <p className="text-[11px] leading-relaxed text-faint">
            Tip: drag from a node’s right handle to another node’s left handle to connect. Select a node or connection and press Delete to remove it.
          </p>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex h-[calc(100dvh-13.5rem)] min-h-[560px] flex-col">
      {/* Toolbar */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="mr-auto flex min-w-0 items-center gap-2">
          <h1 className="truncate text-lg font-semibold tracking-tight">{name || 'Untitled workflow'}</h1>
          {initial.isDemo && !dirty && <DemoBadge />}
          {dirty ? <Badge tone="warn">Unsaved</Badge> : <Badge tone="ok">Saved</Badge>}
          {live && <span className="hidden text-xs text-faint md:inline">Updated {fmtDateTime(live.updatedAt)}</span>}
        </div>
        <label className="relative">
          <span className="sr-only">Open another workflow</span>
          <FolderOpen className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-faint" aria-hidden />
          <select className="input !h-8 !w-auto max-w-[200px] !py-0 !pl-8 text-xs" value={savedWorkflows.some((w) => w.id === wfId) ? wfId : ''} onChange={(e) => e.target.value && void openOther(e.target.value)}>
            {!savedWorkflows.some((w) => w.id === wfId) && <option value="">Load workflow…</option>}
            {savedWorkflows.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
        </label>
        <Button size="sm" variant="ghost" icon={<Maximize2 className="size-3.5" />} onClick={() => rf.fitView({ padding: 0.2, duration: 300 })}>Fit</Button>
        <Button size="sm" variant="outline" icon={<Trash2 className="size-3.5" />} onClick={() => void onDelete()} className="hover:!text-danger">{saved ? 'Delete' : 'Discard'}</Button>
        <Button size="sm" variant="secondary" icon={<Save className="size-3.5" />} onClick={() => onSave()} disabled={!dirty && saved}>Save</Button>
        <Button size="sm" variant="primary" icon={running ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />} onClick={runSimulation} disabled={running || nodes.length === 0}>
          {running ? 'Running…' : 'Run simulation'}
        </Button>
      </div>
      <div className="mb-3 flex items-start gap-2 rounded-lg border border-info/20 bg-info/[0.05] px-3 py-2 text-xs text-muted">
        <FlaskConical className="mt-0.5 size-3.5 shrink-0 text-info" aria-hidden />
        <span>
          <strong className="font-medium text-fg">Simulation mode.</strong> Runs execute locally against sample records from your dataset. Email/Slack steps are simulated and never sent; in-app notifications are real.
        </span>
      </div>

      <div className="card flex min-h-0 flex-1 overflow-hidden">
        {/* Palette */}
        <aside className="hidden w-48 shrink-0 flex-col border-r border-line md:flex" aria-label="Node palette">
          <p className="eyebrow px-3 pb-2 pt-3">Add node</p>
          <ul className="flex-1 space-y-1 overflow-y-auto px-2 pb-3">
            {NODE_ORDER.map((k) => {
              const spec = NODE_SPECS[k];
              const Icon = NODE_ICONS[k];
              return (
                <li key={k}>
                  <button
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/voiceos-node', k);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onClick={() => addNode(k)}
                    className="group flex w-full items-center gap-2.5 rounded-lg border border-transparent px-2 py-2 text-left text-sm text-muted transition hover:border-line hover:bg-surface-2 hover:text-fg"
                    title={`${spec.description} Click to add, or drag onto the canvas.`}
                  >
                    <span className="grid size-6 shrink-0 place-items-center rounded-md" style={{ background: `${spec.color}1f`, color: spec.color }}>
                      <Icon className="size-3.5" aria-hidden />
                    </span>
                    <span className="flex-1 truncate">{spec.title}</span>
                    <Plus className="size-3.5 opacity-0 transition group-hover:opacity-100" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Canvas */}
        <div className="relative min-w-0 flex-1">
          {/* Mobile palette */}
          <div className="absolute inset-x-2 top-2 z-10 flex gap-1 overflow-x-auto rounded-lg border border-line bg-surface/95 p-1 md:hidden">
            {NODE_ORDER.map((k) => {
              const Icon = NODE_ICONS[k];
              return (
                <button key={k} onClick={() => addNode(k)} className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] text-muted hover:bg-white/5" aria-label={`Add ${NODE_SPECS[k].title} node`}>
                  <Icon className="size-3" style={{ color: NODE_SPECS[k].color }} aria-hidden />
                  {NODE_SPECS[k].title}
                </button>
              );
            })}
          </div>
          <div ref={wrapper} className="h-full w-full" onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }} onDrop={onDrop}>
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              onNodesChange={(c) => {
                onNodesChange(c);
                if (c.some((x) => x.type === 'remove' || (x.type === 'position' && x.dragging === false))) setDirty(true);
                if (c.some((x) => x.type === 'remove')) setSelectedId(null);
              }}
              onEdgesChange={(c) => {
                onEdgesChange(c);
                if (c.some((x) => x.type === 'remove')) {
                  markDirty();
                  setSelectedEdgeId(null);
                }
              }}
              onConnect={onConnect}
              isValidConnection={isValidConnection}
              onNodeClick={(_, n) => {
                setSelectedId(n.id);
                setSelectedEdgeId(null);
                setMobilePanel('inspector');
              }}
              onEdgeClick={(_, e) => {
                setSelectedEdgeId(e.id);
                setSelectedId(null);
                setMobilePanel('inspector');
              }}
              onPaneClick={() => {
                setSelectedId(null);
                setSelectedEdgeId(null);
              }}
              deleteKeyCode={['Backspace', 'Delete']}
              fitView
              fitViewOptions={{ padding: 0.2 }}
              minZoom={0.2}
              maxZoom={2}
              proOptions={{ hideAttribution: false }}
              colorMode="dark"
            >
              <Background variant={BackgroundVariant.Dots} gap={22} size={1} color="#2a2f37" />
              <Controls showInteractive={false} position="bottom-left" />
              <MiniMap pannable zoomable position="bottom-right" style={{ width: 150, height: 96 }} nodeColor={(n) => NODE_SPECS[(n.data as WorkflowNodeData).kind]?.color ?? '#555'} nodeStrokeWidth={0} className="!hidden sm:!block" />
            </ReactFlow>
          </div>
          {nodes.length === 0 && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <p className="rounded-lg border border-dashed border-line-strong bg-surface/80 px-4 py-3 text-sm text-muted">Add a Trigger node to start building.</p>
            </div>
          )}
          <button
            onClick={() => setMobilePanel((p) => (p === 'inspector' ? 'none' : 'inspector'))}
            className="absolute right-2 top-12 z-10 rounded-lg border border-line bg-surface/95 px-2.5 py-1 text-xs text-muted lg:hidden"
            aria-expanded={mobilePanel === 'inspector'}
          >
            {mobilePanel === 'inspector' ? 'Hide panel' : `Inspector${errors.length ? ` · ${errors.length} errors` : ''}`}
          </button>
        </div>

        {/* Inspector */}
        <aside className="hidden w-80 shrink-0 border-l border-line lg:block" aria-label="Inspector">
          {inspector}
        </aside>
        {mobilePanel === 'inspector' && (
          <aside className="absolute inset-x-3 bottom-3 z-20 max-h-[60%] overflow-y-auto rounded-xl border border-line-strong bg-surface shadow-2xl lg:hidden" aria-label="Inspector">
            {inspector}
          </aside>
        )}
      </div>
    </div>
  );
}

function NodeInspector({ node, issues, onChange, onDelete, onClose }: { node: FNode; issues: string[]; onChange: (p: Partial<WorkflowNodeData>) => void; onDelete: () => void; onClose: () => void }) {
  const spec = NODE_SPECS[node.data.kind];
  const Icon = NODE_ICONS[node.data.kind];
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <span className="grid size-7 place-items-center rounded-md" style={{ background: `${spec.color}1f`, color: spec.color }}>
          <Icon className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{spec.title}</p>
          <p className="truncate text-[11px] text-faint">{spec.description}</p>
        </div>
        <button onClick={onClose} className="rounded-md p-1 text-faint hover:bg-white/5 hover:text-fg" aria-label="Close inspector">
          <X className="size-4" />
        </button>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <Field label="Label" htmlFor={`lbl-${node.id}`}>
          <input id={`lbl-${node.id}`} className="input" value={node.data.label} onChange={(e) => onChange({ label: e.target.value })} maxLength={60} />
        </Field>
        {spec.fields.filter((f) => isFieldActive(f, node.data.config)).map((f) => {
          const id = `${node.id}-${f.key}`;
          const val = node.data.config[f.key] ?? '';
          const missing = f.required && !val.trim();
          return (
            <Field key={f.key} label={`${f.label}${f.required ? ' *' : ''}`} htmlFor={id} error={missing ? 'Required' : undefined} hint={f.help}>
              {f.type === 'select' ? (
                <select id={id} className="input" value={val} onChange={(e) => onChange({ config: { [f.key]: e.target.value } })}>
                  {f.options!.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              ) : (
                <input id={id} className="input" inputMode={f.type === 'number' ? 'numeric' : undefined} value={val} placeholder={f.placeholder} aria-invalid={missing} onChange={(e) => onChange({ config: { [f.key]: e.target.value } })} />
              )}
            </Field>
          );
        })}
        {issues.length > 0 && (
          <ul className="space-y-1 rounded-lg border border-warn/20 bg-warn/[0.04] p-2.5">
            {issues.map((m, i) => (
              <li key={i} className="flex gap-1.5 text-xs text-muted">
                <AlertTriangle className="mt-0.5 size-3 shrink-0 text-warn" aria-hidden /> {m}
              </li>
            ))}
          </ul>
        )}
        {node.data.kind === 'condition' && (
          <p className="flex gap-1.5 text-xs text-faint">
            <Info className="mt-0.5 size-3 shrink-0" aria-hidden /> Connect the green handle for records that match, the red handle for the rest.
          </p>
        )}
      </div>
      <div className="border-t border-line p-3">
        <Button variant="outline" size="sm" className="w-full justify-center hover:!text-danger" icon={<Trash2 className="size-3.5" />} onClick={onDelete}>
          Delete node
        </Button>
      </div>
    </div>
  );
}

function RunResult({ result, onClose }: { result: SimResult; onClose: () => void }) {
  return (
    <section className={cn('rounded-xl border p-3', result.ok ? 'border-ok/25 bg-ok/[0.04]' : 'border-danger/25 bg-danger/[0.04]')} aria-live="polite">
      <div className="flex items-start gap-2">
        {result.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden /> : <XCircle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />}
        <p className="flex-1 text-xs text-muted">
          <span className="font-medium text-fg">Simulated run · </span>
          {result.message}
        </p>
        <button onClick={onClose} className="text-faint hover:text-fg" aria-label="Dismiss run result">
          <X className="size-3.5" />
        </button>
      </div>
      <ol className="mt-3 space-y-1.5">
        {result.steps.map((s) => (
          <li key={s.nodeId} className="text-[11px]">
            <span className={cn('font-medium', s.status === 'error' ? 'text-danger' : s.status === 'skipped' ? 'text-faint' : 'text-fg')}>{s.label}</span>
            <span className="text-faint"> — {s.detail}</span>
          </li>
        ))}
      </ol>
      {result.notifications.length > 0 && (
        <div className="mt-3 border-t border-line pt-2">
          {result.notifications.map((n, i) => (
            <p key={i} className="text-[11px] text-muted">
              {n.simulated ? `Simulated ${n.channel} (not sent)` : 'In-app notification sent'} → {n.recipient}: “{n.message}”
            </p>
          ))}
        </div>
      )}
    </section>
  );
}

export default function WorkflowEditor({ id }: { id: string }) {
  const { workflows } = useStore();
  const { navigate } = useRouter();
  // Snapshot the workflow once per mount; the editor keeps its own working copy.
  const [initial] = useState<{ wf: Workflow | null; isNew: boolean }>(() => {
    if (id === 'new') return { wf: blankWorkflow(), isNew: true };
    const wf = workflows.find((w) => w.id === id);
    return { wf: wf ? structuredClone(wf) : null, isNew: false };
  });

  if (!initial.wf)
    return (
      <EmptyState
        icon={<WorkflowIcon className="size-5" />}
        title="Workflow not found"
        description="It may have been deleted."
        action={<Button variant="primary" onClick={() => navigate('/workflows')}>All workflows</Button>}
        className="py-24"
      />
    );

  return (
    <ReactFlowProvider>
      <Editor initial={initial.wf} isNew={initial.isNew} />
    </ReactFlowProvider>
  );
}
