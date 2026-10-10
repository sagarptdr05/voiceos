import type { Priority, ProjectStatus } from '../../types';

export const STATUS_META: Record<ProjectStatus, { label: string; tone: 'info' | 'accent' | 'warn' | 'ok'; color: string }> = {
  planning: { label: 'Planning', tone: 'info', color: '#6aa7ff' },
  active: { label: 'Active', tone: 'accent', color: '#4fd1b5' },
  'on-hold': { label: 'On hold', tone: 'warn', color: '#fbbf24' },
  completed: { label: 'Completed', tone: 'ok', color: '#4ade80' },
};

export const PRIORITY_META: Record<Priority, { label: string; tone: 'neutral' | 'info' | 'warn' | 'danger'; color: string; rank: number }> = {
  low: { label: 'Low', tone: 'neutral', color: '#64748b', rank: 0 },
  medium: { label: 'Medium', tone: 'info', color: '#6aa7ff', rank: 1 },
  high: { label: 'High', tone: 'warn', color: '#f5b454', rank: 2 },
  critical: { label: 'Critical', tone: 'danger', color: '#f87171', rank: 3 },
};
