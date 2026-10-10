import { memo } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { Bell, CheckCircle2, CircleDot, Database, GitBranch, Loader2, LogOut, ShieldCheck, Shuffle, XCircle, Zap, type LucideIcon } from 'lucide-react';
import type { NodeKind, WorkflowNodeData } from '../../types';
import { NODE_SPECS } from '../../lib/nodeCatalog';
import { cn } from '../../lib/utils';

export const NODE_ICONS: Record<NodeKind, LucideIcon> = {
  trigger: Zap,
  dataInput: Database,
  validation: ShieldCheck,
  condition: GitBranch,
  transformation: Shuffle,
  notification: Bell,
  output: LogOut,
};

function summary(d: WorkflowNodeData): string {
  const c = d.config;
  switch (d.kind) {
    case 'trigger':
      return c.triggerType === 'schedule' ? `Schedule · ${c.schedule || 'not set'}` : c.triggerType?.replace('-', ' ') ?? '';
    case 'dataInput':
      return `${c.source === 'demo-transactions' ? 'Demo data' : 'Active dataset'} · ${c.recordLimit || '?'} rows`;
    case 'validation':
      return `Requires ${c.requiredFields || '—'}${c.rule ? ` · ${c.rule}` : ''}`;
    case 'condition':
      return `${c.field || '?'} ${c.operator || '?'} ${c.operator === 'missing' ? '' : c.value || '?'}`;
    case 'transformation':
      return `${c.operation} · ${c.field === '*' ? 'all fields' : c.field}`;
    case 'notification':
      return `${c.channel}${c.channel !== 'in-app' ? ' (simulated)' : ''} → ${c.recipient || '?'}`;
    case 'output':
      return c.destination?.replace('-', ' ') ?? '';
  }
}

type VNode = Node<WorkflowNodeData, 'voiceNode'>;

export const FlowNode = memo(function FlowNode({ data, selected }: NodeProps<VNode>) {
  const spec = NODE_SPECS[data.kind];
  const Icon = NODE_ICONS[data.kind];
  const status = data.status ?? 'idle';
  const hasIssue = !!data.statusDetail && status === 'idle';
  return (
    <div
      className={cn(
        'w-[220px] rounded-xl border bg-surface-2 shadow-lg shadow-black/30 transition-[border-color,box-shadow]',
        selected ? 'border-accent shadow-[0_0_0_3px_color-mix(in_oklab,var(--accent)_20%,transparent)]' : 'border-line-strong',
        status === 'running' && 'border-accent',
        status === 'error' && 'border-danger',
        status === 'success' && 'border-ok/60',
        status === 'skipped' && 'opacity-55',
      )}
      aria-label={`${spec.title} node: ${data.label}`}
    >
      {spec.hasInput && <Handle type="target" position={Position.Left} className="!size-2.5 !border-2" />}
      <div className="flex items-center gap-2 border-b border-line px-3 py-2">
        <span className="grid size-6 place-items-center rounded-md" style={{ background: `${spec.color}1f`, color: spec.color }}>
          <Icon className="size-3.5" aria-hidden />
        </span>
        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-faint">{spec.title}</span>
        <span className="ml-auto">
          {status === 'running' && <Loader2 className="size-3.5 animate-spin text-accent" aria-label="Running" />}
          {status === 'success' && <CheckCircle2 className="size-3.5 text-ok" aria-label="Succeeded" />}
          {status === 'error' && <XCircle className="size-3.5 text-danger" aria-label="Failed" />}
          {status === 'skipped' && <CircleDot className="size-3.5 text-faint" aria-label="Skipped" />}
          {hasIssue && <span className="block size-2 rounded-full bg-warn" title={data.statusDetail} aria-label="Has validation issues" />}
        </span>
      </div>
      <div className="px-3 py-2.5">
        <p className="truncate text-[13px] font-medium text-fg">{data.label}</p>
        <p className="mt-0.5 truncate text-[11px] text-muted">{summary(data)}</p>
        {data.statusDetail && status !== 'idle' && <p className={cn('mt-1.5 line-clamp-2 text-[11px]', status === 'error' ? 'text-danger' : 'text-accent')}>{data.statusDetail}</p>}
      </div>
      {spec.outputs.length === 1 && <Handle type="source" position={Position.Right} id="out" className="!size-2.5 !border-2" />}
      {data.kind === 'condition' && (
        <>
          <Handle type="source" position={Position.Right} id="true" style={{ top: '38%' }} className="!size-2.5 !border-2 !border-ok" />
          <Handle type="source" position={Position.Right} id="false" style={{ top: '74%' }} className="!size-2.5 !border-2 !border-danger" />
          <span className="pointer-events-none absolute -right-9 top-[38%] -translate-y-1/2 text-[10px] font-medium text-ok">true</span>
          <span className="pointer-events-none absolute -right-10 top-[74%] -translate-y-1/2 text-[10px] font-medium text-danger">false</span>
        </>
      )}
    </div>
  );
});
