// Workflow generation from natural language, graph validation, and local simulation.
import type { NodeKind, Workflow, WorkflowEdge, WorkflowNode } from '../types';
import { NODE_SPECS, isFieldActive } from './nodeCatalog';
import { classifyRisk, parseRiskScore } from './risk';
import { titleCase, uid } from './utils';

// ---------------------------------------------------------------------------
// Construction helpers
// ---------------------------------------------------------------------------

export function makeNode(
  kind: NodeKind,
  position: { x: number; y: number },
  overrides: { label?: string; config?: Record<string, string> } = {},
): WorkflowNode {
  const spec = NODE_SPECS[kind];
  return {
    id: uid('n'),
    type: 'voiceNode',
    position,
    data: {
      kind,
      label: overrides.label ?? spec.defaultLabel,
      config: { ...spec.defaults, ...(overrides.config ?? {}) },
      status: 'idle',
    },
  };
}

export function makeEdge(source: string, target: string, sourceHandle: string | null = null): WorkflowEdge {
  return {
    id: uid('e'),
    source,
    target,
    sourceHandle,
    targetHandle: null,
    label: sourceHandle && sourceHandle !== 'out' ? sourceHandle : undefined,
  };
}

// ---------------------------------------------------------------------------
// Natural language -> graph
// ---------------------------------------------------------------------------

export interface GeneratedWorkflow {
  name: string;
  description: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  steps: string[]; // human readable summary of what was derived
}

const has = (text: string, re: RegExp) => re.test(text);

export function generateWorkflowFromText(input: string, explicitName?: string): GeneratedWorkflow {
  const text = ` ${input.toLowerCase()} `;
  const steps: string[] = [];

  // Trigger
  let triggerType = 'manual';
  let schedule = '';
  let triggerLabel = 'Manual trigger';
  const sched = text.match(/\b(every\s+(?:day|hour|morning|night|week|monday|minute)|daily|hourly|nightly|weekly)\b/);
  if (sched) {
    triggerType = 'schedule';
    schedule = sched[1];
    triggerLabel = `Scheduled: ${sched[1]}`;
  } else if (has(text, /\b(webhook|incoming|api request|real[- ]?time|stream)/)) {
    triggerType = 'webhook';
    triggerLabel = 'Incoming data (webhook)';
  } else if (has(text, /\bupload/)) {
    triggerType = 'file-upload';
    triggerLabel = 'On file upload';
  }
  steps.push(`Trigger: ${triggerLabel}`);

  const mentionsRisk = has(text, /\b(risk|risky|fraud|suspicious|anomal)/);
  const wantsValidation = has(text, /\b(validat|verify|check|quality|missing|malformed|complete)/);
  const wantsRouting = has(text, /\b(route|routes|routing|if |invalid|flag|split|branch|threshold|escalat|separate)/) || mentionsRisk;
  const wantsTransform = has(text, /\b(transform|normali[sz]|clean|enrich|format|convert|standardi[sz]|round|uppercase|tag)/);
  const wantsNotify = has(text, /\b(notify|notif|alert|email|slack|message|tell|inform|ping)/);
  const wantsReview = has(text, /\breview/);
  const channel = has(text, /\bemail/) ? 'email' : has(text, /\bslack/) ? 'slack' : 'in-app';
  const mainDest = has(text, /\breport/) ? 'report' : has(text, /\barchive/) ? 'archive' : 'local-store';

  const subject = has(text, /\btransaction/) ? 'transactions' : has(text, /\brecord/) ? 'records' : 'records';

  const nodes: WorkflowNode[] = [];
  const edges: WorkflowEdge[] = [];
  const COL = 270;
  let col = 0;
  const add = (kind: NodeKind, y: number, overrides?: { label?: string; config?: Record<string, string> }) => {
    const n = makeNode(kind, { x: col * COL, y }, overrides);
    nodes.push(n);
    return n;
  };

  const trigger = add('trigger', 0, { label: triggerLabel, config: { triggerType, schedule } });
  col++;
  const inputNode = add('dataInput', 0, {
    label: subject === 'transactions' ? 'Load transactions' : 'Load incoming records',
    config: { source: 'active-dataset', recordLimit: '100' },
  });
  edges.push(makeEdge(trigger.id, inputNode.id));
  steps.push('Data input: active dataset (100 records)');
  let tail = inputNode;
  col++;

  if (wantsValidation || (wantsRouting && !mentionsRisk)) {
    const v = add('validation', 0, {
      label: 'Validate records',
      config: { requiredFields: 'transaction_id, amount', rule: 'amount > 0' },
    });
    edges.push(makeEdge(tail.id, v.id));
    tail = v;
    col++;
    steps.push('Validation: required fields + amount > 0');
  }

  const thresholdMatch = text.match(/(?:above|over|greater than|>=?|exceeds?)\s*(0?\.\d+|\d+(?:\.\d+)?)/);

  if (wantsRouting) {
    // Risk routing takes precedence when the request talks about risk.
    const riskRoute = mentionsRisk;
    let threshold = '0.75';
    if (riskRoute && thresholdMatch) {
      const t = Number(thresholdMatch[1]);
      if (Number.isFinite(t)) threshold = String(t > 1 ? t / 100 : t);
    }
    const cond = add('condition', 0, {
      label: riskRoute ? `Risk score ≥ ${threshold}?` : 'Is record valid?',
      config: riskRoute
        ? { field: 'risk_score', operator: '>=', value: threshold }
        : { field: '_valid', operator: '==', value: 'true' },
    });
    edges.push(makeEdge(tail.id, cond.id));
    steps.push(riskRoute ? `Condition: risk_score ≥ ${threshold}` : 'Condition: route valid vs. invalid records');
    col++;

    const flaggedHandle = riskRoute ? 'true' : 'false';
    const cleanHandle = riskRoute ? 'false' : 'true';
    const branchCol = col;

    // Clean branch (top)
    let cleanTail: WorkflowNode = cond;
    let cleanHandleUsed: string | null = cleanHandle;
    if (wantsTransform) {
      col = branchCol;
      const t = add('transformation', -120, {
        label: riskRoute ? 'Tag risk tier' : 'Normalize records',
        config: riskRoute ? { operation: 'tag-risk', field: 'risk_score' } : { operation: 'trim', field: '*' },
      });
      edges.push(makeEdge(cleanTail.id, t.id, cleanHandleUsed));
      cleanTail = t;
      cleanHandleUsed = null;
      steps.push('Transformation on the clean branch');
    }
    col = cleanTail === cond ? branchCol : branchCol + 1;
    const outMain = add('output', -120, {
      label: mainDest === 'report' ? 'Add to report' : mainDest === 'archive' ? 'Archive records' : 'Store clean records',
      config: { destination: mainDest },
    });
    edges.push(makeEdge(cleanTail.id, outMain.id, cleanHandleUsed));

    // Flagged branch (bottom)
    col = branchCol;
    let flagTail: WorkflowNode = cond;
    let flagHandleUsed: string | null = flaggedHandle;
    if (wantsNotify || wantsReview) {
      const n = add('notification', 120, {
        label: riskRoute ? 'Alert risk team' : 'Notify reviewers',
        config: {
          channel,
          recipient: riskRoute ? 'Risk team' : 'Review team',
          message: riskRoute ? '{count} high-risk transactions flagged' : '{count} invalid records need review',
        },
      });
      edges.push(makeEdge(flagTail.id, n.id, flagHandleUsed));
      flagTail = n;
      flagHandleUsed = null;
      col++;
      steps.push(`Notification: ${channel === 'in-app' ? 'in-app' : `${channel} (simulated)`}`);
    }
    const outReview = add('output', 120, {
      label: riskRoute ? 'Risk review queue' : 'Manual review queue',
      config: { destination: wantsReview || riskRoute ? 'review-queue' : 'archive' },
    });
    edges.push(makeEdge(flagTail.id, outReview.id, flagHandleUsed));
    steps.push(riskRoute ? 'Flagged records → risk review queue' : 'Invalid records → manual review queue');
  } else {
    if (wantsTransform) {
      const t = add('transformation', 0, { label: 'Transform records', config: { operation: 'trim', field: '*' } });
      edges.push(makeEdge(tail.id, t.id));
      tail = t;
      col++;
      steps.push('Transformation: trim whitespace');
    }
    if (wantsNotify) {
      const n = add('notification', 0, {
        label: 'Send notification',
        config: { channel, recipient: 'Team', message: '{count} records processed' },
      });
      edges.push(makeEdge(tail.id, n.id));
      tail = n;
      col++;
      steps.push(`Notification: ${channel === 'in-app' ? 'in-app' : `${channel} (simulated)`}`);
    }
    const out = add('output', 0, { label: 'Store results', config: { destination: mainDest } });
    edges.push(makeEdge(tail.id, out.id));
    steps.push(`Output: ${mainDest}`);
  }

  const name = explicitName?.trim() || deriveName({ mentionsRisk, wantsValidation, wantsRouting, wantsTransform, wantsNotify, wantsReview, triggerType });
  return { name, description: input.trim(), nodes, edges, steps };
}

function deriveName(f: {
  mentionsRisk: boolean;
  wantsValidation: boolean;
  wantsRouting: boolean;
  wantsTransform: boolean;
  wantsNotify: boolean;
  wantsReview: boolean;
  triggerType: string;
}): string {
  const parts: string[] = [];
  if (f.mentionsRisk) parts.push('Risk screening');
  else if (f.wantsValidation) parts.push('Data validation');
  if (f.wantsTransform) parts.push('transformation');
  if (f.wantsRouting && f.wantsReview) parts.push('review routing');
  else if (f.wantsNotify) parts.push('alerts');
  if (!parts.length) parts.push(f.triggerType === 'schedule' ? 'Scheduled pipeline' : 'Data pipeline');
  const s = parts.join(' & ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

export interface ValidationIssue {
  severity: 'error' | 'warning';
  message: string;
  nodeId?: string;
}

export function validateWorkflowGraph(nodes: WorkflowNode[], edges: WorkflowEdge[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (nodes.length === 0) {
    issues.push({ severity: 'error', message: 'Workflow has no nodes. Add a Trigger to begin.' });
    return issues;
  }
  const triggers = nodes.filter((n) => n.data.kind === 'trigger');
  if (triggers.length === 0) issues.push({ severity: 'error', message: 'Add a Trigger node to start the workflow.' });
  if (triggers.length > 1) issues.push({ severity: 'warning', message: `${triggers.length} triggers found; all will run.` });
  if (!nodes.some((n) => n.data.kind === 'output'))
    issues.push({ severity: 'warning', message: 'No Output node — results will not be stored anywhere.' });

  const incoming = new Map<string, WorkflowEdge[]>();
  const outgoing = new Map<string, WorkflowEdge[]>();
  for (const e of edges) {
    incoming.set(e.target, [...(incoming.get(e.target) ?? []), e]);
    outgoing.set(e.source, [...(outgoing.get(e.source) ?? []), e]);
  }

  for (const n of nodes) {
    const spec = NODE_SPECS[n.data.kind];
    const label = `"${n.data.label}"`;
    if (spec.hasInput && !(incoming.get(n.id)?.length))
      issues.push({ severity: 'error', nodeId: n.id, message: `${label} has no incoming connection.` });
    if (spec.outputs.length === 1 && !(outgoing.get(n.id)?.length))
      issues.push({ severity: 'error', nodeId: n.id, message: `${label} is not connected to a next step.` });
    if (n.data.kind === 'condition') {
      const outs = outgoing.get(n.id) ?? [];
      for (const h of ['true', 'false']) {
        if (!outs.some((e) => e.sourceHandle === h))
          issues.push({ severity: 'warning', nodeId: n.id, message: `${label} has no "${h}" branch; those records are dropped.` });
      }
    }
    for (const f of spec.fields) {
      if (!f.required || !isFieldActive(f, n.data.config)) continue;
      const val = (n.data.config[f.key] ?? '').trim();
      if (!val) issues.push({ severity: 'error', nodeId: n.id, message: `${label}: "${f.label}" is required.` });
    }
    if (n.data.kind === 'dataInput') {
      const lim = Number(n.data.config.recordLimit);
      if (!Number.isInteger(lim) || lim < 1 || lim > 5000)
        issues.push({ severity: 'error', nodeId: n.id, message: `${label}: record limit must be a whole number from 1 to 5000.` });
    }
    if (n.data.kind === 'validation' && n.data.config.rule?.trim() && !parseRule(n.data.config.rule))
      issues.push({ severity: 'error', nodeId: n.id, message: `${label}: rule "${n.data.config.rule}" is not in "field op value" format.` });
    if (n.data.kind === 'condition' && n.data.config.operator !== 'missing' && !(n.data.config.value ?? '').trim())
      issues.push({ severity: 'error', nodeId: n.id, message: `${label}: a comparison value is required.` });
  }

  // Cycle detection (Kahn's algorithm)
  const indeg = new Map(nodes.map((n) => [n.id, 0]));
  for (const e of edges) indeg.set(e.target, (indeg.get(e.target) ?? 0) + 1);
  const queue = nodes.filter((n) => indeg.get(n.id) === 0).map((n) => n.id);
  let visited = 0;
  while (queue.length) {
    const id = queue.shift()!;
    visited++;
    for (const e of outgoing.get(id) ?? []) {
      indeg.set(e.target, (indeg.get(e.target) ?? 0) - 1);
      if (indeg.get(e.target) === 0) queue.push(e.target);
    }
  }
  if (visited < nodes.length) issues.push({ severity: 'error', message: 'Workflow contains a cycle. Remove a looping connection.' });

  // Reachability from triggers
  const reach = new Set<string>();
  const stack = triggers.map((t) => t.id);
  while (stack.length) {
    const id = stack.pop()!;
    if (reach.has(id)) continue;
    reach.add(id);
    for (const e of outgoing.get(id) ?? []) stack.push(e.target);
  }
  if (triggers.length)
    for (const n of nodes)
      if (!reach.has(n.id) && incoming.get(n.id)?.length)
        issues.push({ severity: 'warning', nodeId: n.id, message: `"${n.data.label}" is not reachable from a trigger.` });

  return issues;
}

// ---------------------------------------------------------------------------
// Simulation
// ---------------------------------------------------------------------------

type Rec = Record<string, string | number | boolean | undefined>;

export interface SimStep {
  nodeId: string;
  label: string;
  kind: NodeKind;
  status: 'success' | 'error' | 'skipped';
  recordsIn: number;
  recordsOut: number;
  detail: string;
}

export interface SimNotification {
  channel: string;
  recipient: string;
  message: string;
  simulated: boolean;
}

export interface SimResult {
  ok: boolean;
  message: string;
  steps: SimStep[];
  recordsIn: number;
  recordsOut: number;
  notifications: SimNotification[];
  outputs: { label: string; destination: string; count: number }[];
}

const RULE_RE = /^\s*([\w.]+)\s*(>=|<=|==|!=|>|<)\s*(.+?)\s*$/;
export function parseRule(rule: string): { field: string; op: string; value: string } | null {
  const m = rule.match(RULE_RE);
  return m ? { field: m[1], op: m[2], value: m[3].replace(/^['"]|['"]$/g, '') } : null;
}

function isMissing(v: unknown): boolean {
  return v === undefined || v === null || (typeof v === 'string' && v.trim() === '');
}

export function compare(left: unknown, op: string, right: string): boolean {
  if (op === 'missing') return isMissing(left);
  if (isMissing(left)) return false;
  const ls = String(left).trim();
  const ln = Number(ls);
  const rn = Number(right);
  const numeric = ls !== '' && right.trim() !== '' && Number.isFinite(ln) && Number.isFinite(rn);
  switch (op) {
    case '==':
      return numeric ? ln === rn : ls.toLowerCase() === right.trim().toLowerCase();
    case '!=':
      return numeric ? ln !== rn : ls.toLowerCase() !== right.trim().toLowerCase();
    case '>':
      return numeric && ln > rn;
    case '>=':
      return numeric && ln >= rn;
    case '<':
      return numeric && ln < rn;
    case '<=':
      return numeric && ln <= rn;
    case 'contains':
      return ls.toLowerCase().includes(right.trim().toLowerCase());
    default:
      return false;
  }
}

/**
 * Executes the workflow graph locally against sample records. Nothing leaves the browser:
 * email/Slack notifications are reported as simulated; in-app notifications are returned to the caller.
 */
export function simulateWorkflow(
  wf: Pick<Workflow, 'nodes' | 'edges'>,
  getRecords: (source: string, limit: number) => Record<string, string>[],
): SimResult {
  const issues = validateWorkflowGraph(wf.nodes, wf.edges).filter((i) => i.severity === 'error');
  if (issues.length) {
    return {
      ok: false,
      message: `Cannot run: ${issues.length} validation error${issues.length > 1 ? 's' : ''}. ${issues[0].message}`,
      steps: [],
      recordsIn: 0,
      recordsOut: 0,
      notifications: [],
      outputs: [],
    };
  }

  const byId = new Map(wf.nodes.map((n) => [n.id, n]));
  const outgoing = new Map<string, WorkflowEdge[]>();
  const indeg = new Map(wf.nodes.map((n) => [n.id, 0]));
  for (const e of wf.edges) {
    outgoing.set(e.source, [...(outgoing.get(e.source) ?? []), e]);
    indeg.set(e.target, (indeg.get(e.target) ?? 0) + 1);
  }
  const order: string[] = [];
  const q = wf.nodes.filter((n) => indeg.get(n.id) === 0).map((n) => n.id);
  while (q.length) {
    const id = q.shift()!;
    order.push(id);
    for (const e of outgoing.get(id) ?? []) {
      indeg.set(e.target, (indeg.get(e.target) ?? 0) - 1);
      if (indeg.get(e.target) === 0) q.push(e.target);
    }
  }

  const inbox = new Map<string, Rec[]>();
  const reached = new Set<string>();
  const steps: SimStep[] = [];
  const notifications: SimNotification[] = [];
  const outputs: SimResult['outputs'] = [];
  let recordsIn = 0;

  const send = (fromId: string, handle: string | null, recs: Rec[]) => {
    for (const e of outgoing.get(fromId) ?? []) {
      const matches = handle === null ? true : (e.sourceHandle ?? 'out') === handle;
      if (!matches) continue;
      reached.add(e.target);
      inbox.set(e.target, [...(inbox.get(e.target) ?? []), ...recs]);
    }
  };

  for (const id of order) {
    const node = byId.get(id)!;
    const { kind, label, config } = node.data;
    const input = inbox.get(id) ?? [];
    const base = { nodeId: id, label, kind };

    if (kind !== 'trigger' && !reached.has(id)) {
      steps.push({ ...base, status: 'skipped', recordsIn: 0, recordsOut: 0, detail: 'Not reached in this run' });
      continue;
    }

    try {
      switch (kind) {
        case 'trigger': {
          const t = config.triggerType;
          const detail =
            t === 'manual' ? 'Started manually' : `Fired as a simulated ${t === 'file-upload' ? 'file upload' : t} event`;
          steps.push({ ...base, status: 'success', recordsIn: 0, recordsOut: 0, detail });
          send(id, null, []);
          break;
        }
        case 'dataInput': {
          const limit = Math.max(1, Math.min(5000, Number(config.recordLimit) || 50));
          const rows = getRecords(config.source, limit).map((r) => ({ ...r }) as Rec);
          recordsIn += rows.length;
          const merged = [...input, ...rows];
          steps.push({
            ...base,
            status: rows.length ? 'success' : 'error',
            recordsIn: input.length,
            recordsOut: merged.length,
            detail: rows.length ? `Loaded ${rows.length} records` : 'No records available from source',
          });
          send(id, null, merged);
          break;
        }
        case 'validation': {
          const required = (config.requiredFields ?? '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          const rule = config.rule?.trim() ? parseRule(config.rule) : null;
          let invalid = 0;
          const out = input.map((r) => {
            const errors: string[] = [];
            for (const f of required) if (isMissing(r[f])) errors.push(`missing ${f}`);
            if (rule && !compare(r[rule.field], rule.op, rule.value)) errors.push(`failed ${rule.field} ${rule.op} ${rule.value}`);
            if (errors.length) invalid++;
            return { ...r, _valid: errors.length === 0, _errors: errors.join('; ') };
          });
          steps.push({
            ...base,
            status: 'success',
            recordsIn: input.length,
            recordsOut: out.length,
            detail: `${out.length - invalid} valid, ${invalid} invalid`,
          });
          send(id, null, out);
          break;
        }
        case 'condition': {
          const t: Rec[] = [];
          const f: Rec[] = [];
          for (const r of input) (compare(r[config.field], config.operator, config.value ?? '') ? t : f).push(r);
          steps.push({
            ...base,
            status: 'success',
            recordsIn: input.length,
            recordsOut: input.length,
            detail: `${t.length} → true, ${f.length} → false`,
          });
          if (t.length) send(id, 'true', t);
          if (f.length) send(id, 'false', f);
          break;
        }
        case 'transformation': {
          const field = config.field?.trim() || '*';
          let out = input;
          const apply = (r: Rec, fn: (v: unknown) => unknown): Rec => {
            const copy: Rec = { ...r };
            const keys = field === '*' ? Object.keys(copy).filter((k) => !k.startsWith('_')) : [field];
            for (const k of keys) copy[k] = fn(copy[k]) as Rec[string];
            return copy;
          };
          switch (config.operation) {
            case 'trim':
              out = input.map((r) => apply(r, (v) => (typeof v === 'string' ? v.trim() : v)));
              break;
            case 'uppercase':
              out = input.map((r) => apply(r, (v) => (typeof v === 'string' ? v.toUpperCase() : v)));
              break;
            case 'round':
              out = input.map((r) =>
                apply(r, (v) => {
                  const n = Number(v);
                  return v !== '' && v !== undefined && Number.isFinite(n) ? Math.round(n * 100) / 100 : v;
                }),
              );
              break;
            case 'drop-empty':
              out = input.filter((r) => (field === '*' ? Object.values(r).every((v) => !isMissing(v)) : !isMissing(r[field])));
              break;
            case 'tag-risk':
              out = input.map((r) => ({ ...r, _risk_tier: classifyRisk(parseRiskScore(r.risk_score)) }));
              break;
          }
          steps.push({
            ...base,
            status: 'success',
            recordsIn: input.length,
            recordsOut: out.length,
            detail: `${titleCase(config.operation.replace('-', ' '))} on ${field === '*' ? 'all fields' : field}`,
          });
          send(id, null, out);
          break;
        }
        case 'notification': {
          const msg = (config.message || '{count} records').replace(/\{count\}/g, String(input.length));
          const simulated = config.channel !== 'in-app';
          if (input.length) notifications.push({ channel: config.channel, recipient: config.recipient, message: msg, simulated });
          steps.push({
            ...base,
            status: input.length ? 'success' : 'skipped',
            recordsIn: input.length,
            recordsOut: input.length,
            detail: input.length
              ? `${simulated ? `Simulated ${config.channel} (not sent)` : 'In-app notification'} → ${config.recipient}: "${msg}"`
              : 'No records — notification not sent',
          });
          send(id, null, input);
          break;
        }
        case 'output': {
          outputs.push({ label, destination: config.destination, count: input.length });
          steps.push({
            ...base,
            status: 'success',
            recordsIn: input.length,
            recordsOut: input.length,
            detail: `${input.length} records → ${config.destination.replace('-', ' ')}`,
          });
          break;
        }
      }
    } catch (err) {
      steps.push({
        ...base,
        status: 'error',
        recordsIn: input.length,
        recordsOut: 0,
        detail: err instanceof Error ? err.message : 'Unexpected error',
      });
    }
  }

  const failed = steps.find((s) => s.status === 'error');
  const recordsOut = outputs.reduce((a, o) => a + o.count, 0);
  return {
    ok: !failed,
    message: failed
      ? `Simulation failed at "${failed.label}": ${failed.detail}`
      : `Simulation complete: ${recordsIn} records in, ${recordsOut} delivered to ${outputs.length} output${outputs.length === 1 ? '' : 's'}.`,
    steps,
    recordsIn,
    recordsOut,
    notifications,
    outputs,
  };
}
