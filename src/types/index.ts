// Core domain types for VOICEOS. All application state is local to the browser.

export type ProjectStatus = 'planning' | 'active' | 'on-hold' | 'completed';
export type Priority = 'low' | 'medium' | 'high' | 'critical';

export interface Project {
  id: string;
  name: string;
  description: string;
  status: ProjectStatus;
  priority: Priority;
  progress: number; // 0-100
  tasksTotal: number;
  tasksCompleted: number;
  owner: string;
  tags: string[];
  createdAt: string; // ISO
  updatedAt: string; // ISO
  isDemo: boolean;
}

export type NodeKind =
  | 'trigger'
  | 'dataInput'
  | 'validation'
  | 'condition'
  | 'transformation'
  | 'notification'
  | 'output';

export type NodeRunStatus = 'idle' | 'running' | 'success' | 'error' | 'skipped';

export interface WorkflowNodeData {
  kind: NodeKind;
  label: string;
  config: Record<string, string>;
  status?: NodeRunStatus;
  statusDetail?: string;
  [key: string]: unknown;
}

export interface WorkflowNode {
  id: string;
  type: 'voiceNode';
  position: { x: number; y: number };
  data: WorkflowNodeData;
}

export interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
  label?: string;
}

export interface WorkflowRun {
  id: string;
  startedAt: string;
  durationMs: number;
  status: 'success' | 'failed';
  recordsIn: number;
  recordsOut: number;
  nodesExecuted: number;
  message: string;
  simulated: true;
}

export interface Workflow {
  id: string;
  name: string;
  description: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  source: 'manual' | 'command' | 'template';
  runs: WorkflowRun[];
  createdAt: string;
  updatedAt: string;
  isDemo: boolean;
}

export type ActivityType = 'project' | 'workflow' | 'command' | 'data' | 'report' | 'system';

export interface ActivityEvent {
  id: string;
  type: ActivityType;
  action: string;
  message: string;
  timestamp: string;
  isDemo: boolean;
}

export interface CommandRecord {
  id: string;
  input: string;
  source: 'voice' | 'text';
  intent: string;
  success: boolean;
  response: string;
  timestamp: string;
}

export type NotificationLevel = 'info' | 'success' | 'warning' | 'error';

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  level: NotificationLevel;
  read: boolean;
  timestamp: string;
  href?: string;
}

export type AccentName = 'teal' | 'violet' | 'amber' | 'blue';

export interface Settings {
  userName: string;
  accent: AccentName;
  density: 'comfortable' | 'compact';
  motion: 'system' | 'reduced' | 'full';
  highContrast: boolean;
  sidebarCollapsed: boolean;
  aiPanelOpen: boolean;
  voice: {
    enabled: boolean;
    language: string;
    autoExecute: boolean;
    spokenFeedback: boolean;
  };
  commands: {
    confirmDestructive: boolean;
    showSuggestions: boolean;
    navigateAfterCreate: boolean;
  };
}

export type ColumnType = 'number' | 'integer' | 'boolean' | 'date' | 'string' | 'empty';

export interface ColumnProfile {
  name: string;
  type: ColumnType;
  missing: number;
  unique: number;
  invalid: number; // values that don't match the inferred type
  min?: number;
  max?: number;
  mean?: number;
  median?: number;
  topValues: { value: string; count: number }[];
}

export interface Dataset {
  name: string;
  source: 'demo' | 'upload';
  columns: string[];
  rows: Record<string, string>[];
  loadedAt: string;
  sizeBytes: number;
  warnings: string[];
}

export interface AnalysisRun {
  id: string;
  datasetName: string;
  source: 'demo' | 'upload';
  rowCount: number;
  high: number;
  medium: number;
  low: number;
  invalidRisk: number;
  timestamp: string;
}

export type ReportType = 'executive' | 'projects' | 'workflows' | 'activity' | 'risk' | 'data-quality';

export interface ReportTable {
  columns: string[];
  rows: (string | number)[][];
  caption?: string;
}

export interface ReportSection {
  heading: string;
  text?: string[];
  metrics?: { label: string; value: string }[];
  table?: ReportTable;
}

export interface Report {
  id: string;
  type: ReportType;
  title: string;
  subtitle: string;
  rangeLabel: string;
  generatedAt: string;
  containsDemoData: boolean;
  sections: ReportSection[];
}

export type RangeKey = '7d' | '30d' | '90d' | 'all';
