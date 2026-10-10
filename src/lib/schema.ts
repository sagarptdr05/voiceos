// Schema-aware validators for data restored from localStorage.
// Invalid records are dropped individually instead of discarding everything.
import type {
  ActivityEvent,
  AnalysisRun,
  AppNotification,
  CommandRecord,
  NodeKind,
  Project,
  Report,
  Settings,
  Workflow,
  WorkflowEdge,
  WorkflowNode,
  WorkflowRun,
} from '../types';
import { arrayOf, isBool, isIso, isNum, isObj, isStr, oneOf } from './storage';
import { clamp } from './utils';

export const PROJECT_STATUSES = ['planning', 'active', 'on-hold', 'completed'] as const;
export const PRIORITIES = ['low', 'medium', 'high', 'critical'] as const;
export const NODE_KINDS: readonly NodeKind[] = [
  'trigger',
  'dataInput',
  'validation',
  'condition',
  'transformation',
  'notification',
  'output',
];

export function validateProject(v: unknown): Project | null {
  if (!isObj(v) || !isStr(v.id) || !isStr(v.name) || !v.name.trim()) return null;
  const now = new Date().toISOString();
  const tasksTotal = isNum(v.tasksTotal) ? Math.max(0, Math.round(v.tasksTotal)) : 0;
  return {
    id: v.id,
    name: v.name.slice(0, 80),
    description: isStr(v.description) ? v.description.slice(0, 1000) : '',
    status: oneOf(v.status, PROJECT_STATUSES, 'planning'),
    priority: oneOf(v.priority, PRIORITIES, 'medium'),
    progress: isNum(v.progress) ? clamp(Math.round(v.progress), 0, 100) : 0,
    tasksTotal,
    tasksCompleted: isNum(v.tasksCompleted) ? clamp(Math.round(v.tasksCompleted), 0, tasksTotal) : 0,
    owner: isStr(v.owner) ? v.owner : 'You',
    tags: Array.isArray(v.tags) ? v.tags.filter(isStr).slice(0, 10) : [],
    createdAt: isIso(v.createdAt) ? v.createdAt : now,
    updatedAt: isIso(v.updatedAt) ? v.updatedAt : now,
    isDemo: isBool(v.isDemo) ? v.isDemo : false,
  };
}

function validateNode(v: unknown): WorkflowNode | null {
  if (!isObj(v) || !isStr(v.id) || !isObj(v.position) || !isObj(v.data)) return null;
  const { x, y } = v.position;
  if (!isNum(x) || !isNum(y)) return null;
  const d = v.data;
  if (!isStr(d.kind) || !(NODE_KINDS as readonly string[]).includes(d.kind)) return null;
  const config: Record<string, string> = {};
  if (isObj(d.config)) for (const [k, val] of Object.entries(d.config)) if (isStr(val)) config[k] = val;
  return {
    id: v.id,
    type: 'voiceNode',
    position: { x, y },
    data: { kind: d.kind as NodeKind, label: isStr(d.label) ? d.label : d.kind, config, status: 'idle' },
  };
}

function validateEdge(v: unknown): WorkflowEdge | null {
  if (!isObj(v) || !isStr(v.id) || !isStr(v.source) || !isStr(v.target)) return null;
  return {
    id: v.id,
    source: v.source,
    target: v.target,
    sourceHandle: isStr(v.sourceHandle) ? v.sourceHandle : null,
    targetHandle: isStr(v.targetHandle) ? v.targetHandle : null,
    label: isStr(v.label) ? v.label : undefined,
  };
}

function validateRun(v: unknown): WorkflowRun | null {
  if (!isObj(v) || !isStr(v.id) || !isIso(v.startedAt)) return null;
  return {
    id: v.id,
    startedAt: v.startedAt,
    durationMs: isNum(v.durationMs) ? v.durationMs : 0,
    status: v.status === 'failed' ? 'failed' : 'success',
    recordsIn: isNum(v.recordsIn) ? v.recordsIn : 0,
    recordsOut: isNum(v.recordsOut) ? v.recordsOut : 0,
    nodesExecuted: isNum(v.nodesExecuted) ? v.nodesExecuted : 0,
    message: isStr(v.message) ? v.message : '',
    simulated: true,
  };
}

export function validateWorkflow(v: unknown): Workflow | null {
  if (!isObj(v) || !isStr(v.id) || !isStr(v.name)) return null;
  const nodes = arrayOf(v.nodes, validateNode) ?? [];
  const ids = new Set(nodes.map((n) => n.id));
  const edges = (arrayOf(v.edges, validateEdge) ?? []).filter((e) => ids.has(e.source) && ids.has(e.target));
  const now = new Date().toISOString();
  return {
    id: v.id,
    name: v.name.slice(0, 80) || 'Untitled workflow',
    description: isStr(v.description) ? v.description : '',
    nodes,
    edges,
    source: oneOf(v.source, ['manual', 'command', 'template'] as const, 'manual'),
    runs: (arrayOf(v.runs, validateRun) ?? []).slice(0, 50),
    createdAt: isIso(v.createdAt) ? v.createdAt : now,
    updatedAt: isIso(v.updatedAt) ? v.updatedAt : now,
    isDemo: isBool(v.isDemo) ? v.isDemo : false,
  };
}

export function validateActivity(v: unknown): ActivityEvent | null {
  if (!isObj(v) || !isStr(v.id) || !isStr(v.message) || !isIso(v.timestamp)) return null;
  return {
    id: v.id,
    type: oneOf(v.type, ['project', 'workflow', 'command', 'data', 'report', 'system'] as const, 'system'),
    action: isStr(v.action) ? v.action : 'event',
    message: v.message,
    timestamp: v.timestamp,
    isDemo: isBool(v.isDemo) ? v.isDemo : false,
  };
}

export function validateCommand(v: unknown): CommandRecord | null {
  if (!isObj(v) || !isStr(v.id) || !isStr(v.input) || !isIso(v.timestamp)) return null;
  return {
    id: v.id,
    input: v.input,
    source: v.source === 'voice' ? 'voice' : 'text',
    intent: isStr(v.intent) ? v.intent : 'unknown',
    success: isBool(v.success) ? v.success : false,
    response: isStr(v.response) ? v.response : '',
    timestamp: v.timestamp,
  };
}

export function validateNotification(v: unknown): AppNotification | null {
  if (!isObj(v) || !isStr(v.id) || !isStr(v.title) || !isIso(v.timestamp)) return null;
  return {
    id: v.id,
    title: v.title,
    body: isStr(v.body) ? v.body : '',
    level: oneOf(v.level, ['info', 'success', 'warning', 'error'] as const, 'info'),
    read: isBool(v.read) ? v.read : false,
    timestamp: v.timestamp,
    href: isStr(v.href) ? v.href : undefined,
  };
}

export function validateAnalysisRun(v: unknown): AnalysisRun | null {
  if (!isObj(v) || !isStr(v.id) || !isIso(v.timestamp) || !isNum(v.rowCount)) return null;
  return {
    id: v.id,
    datasetName: isStr(v.datasetName) ? v.datasetName : 'dataset',
    source: v.source === 'upload' ? 'upload' : 'demo',
    rowCount: v.rowCount,
    high: isNum(v.high) ? v.high : 0,
    medium: isNum(v.medium) ? v.medium : 0,
    low: isNum(v.low) ? v.low : 0,
    invalidRisk: isNum(v.invalidRisk) ? v.invalidRisk : 0,
    timestamp: v.timestamp,
  };
}

export function validateReport(v: unknown): Report | null {
  if (!isObj(v) || !isStr(v.id) || !isStr(v.title) || !isIso(v.generatedAt) || !Array.isArray(v.sections))
    return null;
  // Sections are produced by our own generator; keep only plausibly-shaped entries.
  const sections = v.sections.filter((s): s is Report['sections'][number] => isObj(s) && isStr(s.heading));
  return {
    id: v.id,
    type: oneOf(v.type, ['executive', 'projects', 'workflows', 'activity', 'risk', 'data-quality'] as const, 'executive'),
    title: v.title,
    subtitle: isStr(v.subtitle) ? v.subtitle : '',
    rangeLabel: isStr(v.rangeLabel) ? v.rangeLabel : '',
    generatedAt: v.generatedAt,
    containsDemoData: isBool(v.containsDemoData) ? v.containsDemoData : false,
    sections,
  };
}

export const DEFAULT_SETTINGS: Settings = {
  userName: 'Operator',
  accent: 'teal',
  density: 'comfortable',
  motion: 'system',
  highContrast: false,
  sidebarCollapsed: false,
  aiPanelOpen: true,
  voice: { enabled: true, language: 'en-US', autoExecute: true, spokenFeedback: false },
  commands: { confirmDestructive: true, showSuggestions: true, navigateAfterCreate: true },
};

export function validateSettings(v: unknown): Settings | null {
  if (!isObj(v)) return null;
  const d = DEFAULT_SETTINGS;
  const voice = isObj(v.voice) ? v.voice : {};
  const cmd = isObj(v.commands) ? v.commands : {};
  return {
    userName: isStr(v.userName) && v.userName.trim() ? v.userName.slice(0, 40) : d.userName,
    accent: oneOf(v.accent, ['teal', 'violet', 'amber', 'blue'] as const, d.accent),
    density: oneOf(v.density, ['comfortable', 'compact'] as const, d.density),
    motion: oneOf(v.motion, ['system', 'reduced', 'full'] as const, d.motion),
    highContrast: isBool(v.highContrast) ? v.highContrast : d.highContrast,
    sidebarCollapsed: isBool(v.sidebarCollapsed) ? v.sidebarCollapsed : d.sidebarCollapsed,
    aiPanelOpen: isBool(v.aiPanelOpen) ? v.aiPanelOpen : d.aiPanelOpen,
    voice: {
      enabled: isBool(voice.enabled) ? voice.enabled : d.voice.enabled,
      language: isStr(voice.language) ? voice.language : d.voice.language,
      autoExecute: isBool(voice.autoExecute) ? voice.autoExecute : d.voice.autoExecute,
      spokenFeedback: isBool(voice.spokenFeedback) ? voice.spokenFeedback : d.voice.spokenFeedback,
    },
    commands: {
      confirmDestructive: isBool(cmd.confirmDestructive) ? cmd.confirmDestructive : d.commands.confirmDestructive,
      showSuggestions: isBool(cmd.showSuggestions) ? cmd.showSuggestions : d.commands.showSuggestions,
      navigateAfterCreate: isBool(cmd.navigateAfterCreate) ? cmd.navigateAfterCreate : d.commands.navigateAfterCreate,
    },
  };
}
