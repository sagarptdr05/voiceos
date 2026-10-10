import type { NodeKind } from '../types';

export interface ConfigField {
  key: string;
  label: string;
  type: 'text' | 'select' | 'number';
  options?: { value: string; label: string }[];
  required: boolean;
  placeholder?: string;
  help?: string;
  /** Only required/shown when another field has a given value. */
  when?: { key: string; equals: string };
}

export interface NodeSpec {
  kind: NodeKind;
  title: string;
  description: string;
  color: string; // hex, used for accents on the node
  defaultLabel: string;
  defaults: Record<string, string>;
  fields: ConfigField[];
  hasInput: boolean;
  outputs: { id: string; label?: string }[];
}

const FIELD_OPS = [
  { value: '==', label: 'equals' },
  { value: '!=', label: 'not equals' },
  { value: '>', label: 'greater than' },
  { value: '>=', label: 'greater or equal' },
  { value: '<', label: 'less than' },
  { value: '<=', label: 'less or equal' },
  { value: 'contains', label: 'contains' },
  { value: 'missing', label: 'is missing' },
];

export const NODE_SPECS: Record<NodeKind, NodeSpec> = {
  trigger: {
    kind: 'trigger',
    title: 'Trigger',
    description: 'Starts the workflow (manual, schedule, webhook, or file upload).',
    color: '#4fd1b5',
    defaultLabel: 'Manual trigger',
    defaults: { triggerType: 'manual', schedule: '' },
    fields: [
      {
        key: 'triggerType',
        label: 'Trigger type',
        type: 'select',
        required: true,
        options: [
          { value: 'manual', label: 'Manual run' },
          { value: 'schedule', label: 'Schedule (simulated)' },
          { value: 'webhook', label: 'Incoming webhook (simulated)' },
          { value: 'file-upload', label: 'File upload' },
        ],
      },
      {
        key: 'schedule',
        label: 'Schedule',
        type: 'text',
        required: true,
        placeholder: 'e.g. every day at 09:00',
        when: { key: 'triggerType', equals: 'schedule' },
      },
    ],
    hasInput: false,
    outputs: [{ id: 'out' }],
  },
  dataInput: {
    kind: 'dataInput',
    title: 'Data Input',
    description: 'Loads records from the demo dataset or your uploaded CSV.',
    color: '#6aa7ff',
    defaultLabel: 'Load records',
    defaults: { source: 'active-dataset', recordLimit: '50' },
    fields: [
      {
        key: 'source',
        label: 'Source',
        type: 'select',
        required: true,
        options: [
          { value: 'active-dataset', label: 'Active Data Explorer dataset' },
          { value: 'demo-transactions', label: 'Demo transactions (synthetic)' },
        ],
      },
      { key: 'recordLimit', label: 'Record limit', type: 'number', required: true, placeholder: '50', help: '1 – 5000' },
    ],
    hasInput: true,
    outputs: [{ id: 'out' }],
  },
  validation: {
    kind: 'validation',
    title: 'Validation',
    description: 'Marks each record valid/invalid based on required fields.',
    color: '#a78bfa',
    defaultLabel: 'Validate records',
    defaults: { requiredFields: 'transaction_id, amount', rule: 'amount > 0' },
    fields: [
      {
        key: 'requiredFields',
        label: 'Required fields',
        type: 'text',
        required: true,
        placeholder: 'comma-separated, e.g. id, amount',
      },
      {
        key: 'rule',
        label: 'Extra rule (optional)',
        type: 'text',
        required: false,
        placeholder: 'e.g. amount > 0',
        help: 'Format: field operator value (operators: > >= < <= == !=)',
      },
    ],
    hasInput: true,
    outputs: [{ id: 'out' }],
  },
  condition: {
    kind: 'condition',
    title: 'Condition',
    description: 'Routes records down a "true" or "false" branch.',
    color: '#f5b454',
    defaultLabel: 'Is record valid?',
    defaults: { field: '_valid', operator: '==', value: 'true' },
    fields: [
      { key: 'field', label: 'Field', type: 'text', required: true, placeholder: '_valid or risk_score', help: '_valid is set by a Validation node.' },
      { key: 'operator', label: 'Operator', type: 'select', required: true, options: FIELD_OPS },
      { key: 'value', label: 'Value', type: 'text', required: false, placeholder: 'true / 0.75 / …' },
    ],
    hasInput: true,
    outputs: [
      { id: 'true', label: 'true' },
      { id: 'false', label: 'false' },
    ],
  },
  transformation: {
    kind: 'transformation',
    title: 'Transformation',
    description: 'Cleans or reshapes records (normalize, round, uppercase, drop empty).',
    color: '#5ec8e5',
    defaultLabel: 'Normalize records',
    defaults: { operation: 'trim', field: '*' },
    fields: [
      {
        key: 'operation',
        label: 'Operation',
        type: 'select',
        required: true,
        options: [
          { value: 'trim', label: 'Trim whitespace' },
          { value: 'uppercase', label: 'Uppercase text' },
          { value: 'round', label: 'Round numbers (2 dp)' },
          { value: 'drop-empty', label: 'Drop records with empty field' },
          { value: 'tag-risk', label: 'Tag risk tier from risk_score' },
        ],
      },
      { key: 'field', label: 'Field', type: 'text', required: true, placeholder: '* for all fields' },
    ],
    hasInput: true,
    outputs: [{ id: 'out' }],
  },
  notification: {
    kind: 'notification',
    title: 'Notification',
    description: 'Sends an in-app notification. Email/Slack are simulated only.',
    color: '#f472b6',
    defaultLabel: 'Notify reviewers',
    defaults: { channel: 'in-app', recipient: 'Review team', message: '{count} records need review' },
    fields: [
      {
        key: 'channel',
        label: 'Channel',
        type: 'select',
        required: true,
        options: [
          { value: 'in-app', label: 'In-app notification (real)' },
          { value: 'email', label: 'Email (simulated — nothing is sent)' },
          { value: 'slack', label: 'Slack (simulated — nothing is sent)' },
        ],
      },
      { key: 'recipient', label: 'Recipient', type: 'text', required: true, placeholder: 'Review team' },
      { key: 'message', label: 'Message', type: 'text', required: true, placeholder: '{count} records need review' },
    ],
    hasInput: true,
    outputs: [{ id: 'out' }],
  },
  output: {
    kind: 'output',
    title: 'Output',
    description: 'Terminal step: stores results locally, queues for review, or archives.',
    color: '#94a3b8',
    defaultLabel: 'Store results',
    defaults: { destination: 'local-store' },
    fields: [
      {
        key: 'destination',
        label: 'Destination',
        type: 'select',
        required: true,
        options: [
          { value: 'local-store', label: 'Local results store' },
          { value: 'review-queue', label: 'Manual review queue' },
          { value: 'report', label: 'Include in report' },
          { value: 'archive', label: 'Archive' },
        ],
      },
    ],
    hasInput: true,
    outputs: [],
  },
};

export const NODE_ORDER: NodeKind[] = [
  'trigger',
  'dataInput',
  'validation',
  'condition',
  'transformation',
  'notification',
  'output',
];

export function isFieldActive(field: ConfigField, config: Record<string, string>): boolean {
  if (!field.when) return true;
  return config[field.when.key] === field.when.equals;
}
