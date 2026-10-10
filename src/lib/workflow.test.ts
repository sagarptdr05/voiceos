import { describe, expect, it } from 'vitest';
import { generateWorkflowFromText, simulateWorkflow, validateWorkflowGraph } from './workflow';

const rows = [
  { transaction_id: 'T1', amount: '10', risk_score: '0.9' },
  { transaction_id: 'T2', amount: '', risk_score: '0.2' },
  { transaction_id: '', amount: '5', risk_score: '0.6' },
  { transaction_id: 'T4', amount: '-3', risk_score: '0.8' },
];

describe('workflow generation', () => {
  it('builds validation + routing graph from the spec sentence', () => {
    const g = generateWorkflowFromText('validates incoming data and routes invalid records for review');
    const kinds = g.nodes.map((n) => n.data.kind);
    expect(kinds).toEqual(expect.arrayContaining(['trigger', 'dataInput', 'validation', 'condition', 'output']));
    expect(kinds.filter((k) => k === 'output')).toHaveLength(2);
    const cond = g.nodes.find((n) => n.data.kind === 'condition')!;
    const handles = g.edges.filter((e) => e.source === cond.id).map((e) => e.sourceHandle).sort();
    expect(handles).toEqual(['false', 'true']);
    expect(validateWorkflowGraph(g.nodes, g.edges).filter((i) => i.severity === 'error')).toHaveLength(0);
  });

  it('simulates and routes invalid records to review', () => {
    const g = generateWorkflowFromText('validates incoming data and routes invalid records for review');
    const res = simulateWorkflow(g, () => rows);
    expect(res.ok).toBe(true);
    const review = res.outputs.find((o) => o.destination === 'review-queue')!;
    const clean = res.outputs.find((o) => o.destination !== 'review-queue')!;
    expect(review.count).toBe(3);
    expect(clean.count).toBe(1);
  });

  it('risk routing uses threshold', () => {
    const g = generateWorkflowFromText('flag high risk transactions and alert the team by email');
    const res = simulateWorkflow(g, () => rows);
    expect(res.ok).toBe(true);
    expect(res.notifications[0]?.simulated).toBe(true);
    expect(res.outputs.find((o) => o.destination === 'review-queue')?.count).toBe(2);
  });

  it('reports missing connections', () => {
    const g = generateWorkflowFromText('validate data');
    const issues = validateWorkflowGraph(g.nodes, g.edges.slice(1));
    expect(issues.some((i) => i.severity === 'error' && /incoming/.test(i.message))).toBe(true);
    expect(simulateWorkflow({ nodes: g.nodes, edges: g.edges.slice(1) }, () => rows).ok).toBe(false);
  });
});
