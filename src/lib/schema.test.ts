import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, validateProject, validateSettings, validateWorkflow } from './schema';
import { buildReport } from './reports';
import { summarizeRisk } from './risk';
import { demoProjects, demoTransactions, demoWorkflows } from '../data/demo';

describe('schema validation', () => {
  it('rejects records without a name and clamps values', () => {
    expect(validateProject({ id: 'a', name: '   ' })).toBeNull();
    const p = validateProject({ id: 'a', name: 'X', progress: 140, tasksTotal: 3, tasksCompleted: 9, status: 'weird' });
    expect(p).toMatchObject({ progress: 100, tasksCompleted: 3, status: 'planning', isDemo: false });
  });
  it('fills missing settings with defaults', () => {
    expect(validateSettings({ accent: 'violet' })).toMatchObject({ ...DEFAULT_SETTINGS, accent: 'violet' });
    expect(validateSettings('nope')).toBeNull();
  });
  it('drops edges pointing at missing nodes', () => {
    const wf = validateWorkflow({
      id: 'w',
      name: 'W',
      nodes: [{ id: 'n1', position: { x: 0, y: 0 }, data: { kind: 'trigger', label: 't', config: {} } }],
      edges: [{ id: 'e', source: 'n1', target: 'ghost' }],
    });
    expect(wf?.edges).toHaveLength(0);
  });
});

describe('reports & demo data', () => {
  const input = { projects: demoProjects(), workflows: demoWorkflows(), activity: [], dataset: demoTransactions(), analysisRuns: [] };
  it('builds every report type from state and flags demo data', () => {
    for (const t of ['executive', 'projects', 'workflows', 'activity', 'risk', 'data-quality'] as const) {
      const r = buildReport(t, '30d', input);
      expect(r.sections.length).toBeGreaterThan(0);
    }
    expect(buildReport('projects', '30d', input).containsDemoData).toBe(true);
  });
  it('demo dataset is deterministic and has risk tiers plus quality issues', () => {
    const a = demoTransactions(0);
    const b = demoTransactions(0);
    expect(a.rows).toEqual(b.rows);
    const s = summarizeRisk(a.rows, 'risk_score');
    expect(s.high).toBeGreaterThan(0);
    expect(s.invalid).toBeGreaterThan(0);
    expect(s.high + s.medium + s.low + s.invalid).toBe(a.rows.length);
  });
  it('histogram buckets never straddle tier thresholds', () => {
    const s = summarizeRisk([{ r: '0.74' }, { r: '0.75' }, { r: '0.499' }, { r: '0.5' }, { r: '1' }], 'r');
    const bucketOf = (lo: string) => s.histogram.find((h) => h.bucket.startsWith(lo))!;
    expect(bucketOf('0.70').tier).toBe('medium');
    expect(bucketOf('0.75').tier).toBe('high');
    expect(bucketOf('0.45').tier).toBe('low');
    expect(bucketOf('0.50').tier).toBe('medium');
    expect(s.histogram.reduce((a, h) => a + h.count, 0)).toBe(5);
  });
});
