import { describe, expect, it } from 'vitest';
import { extractRange, parseCommand } from './commands';

describe('parseCommand — spec examples', () => {
  const cases: [string, Record<string, unknown>][] = [
    ['Go to analytics.', { intent: 'show_analytics' }],
    ['Create a project called Nexus.', { intent: 'create_project', name: 'Nexus' }],
    ['Show projects.', { intent: 'list_projects' }],
    ['Search for Nexus.', { intent: 'search', query: 'Nexus' }],
    ['Show analytics for the last seven days.', { intent: 'show_analytics', range: '7d' }],
    ['Open the data explorer.', { intent: 'navigate', page: 'data' }],
    ['Analyze the uploaded dataset.', { intent: 'analyze_dataset' }],
    ['Show high-risk transactions.', { intent: 'show_risk', level: 'high' }],
    ['Generate an activity report.', { intent: 'generate_report', reportType: 'activity' }],
    ['Open settings.', { intent: 'navigate', page: 'settings' }],
    ['Help me.', { intent: 'help' }],
  ];
  for (const [input, expected] of cases) {
    it(input, () => expect(parseCommand(input)).toMatchObject(expected));
  }

  it('workflow command keeps the description', () => {
    const c = parseCommand('Create a workflow that validates incoming data and routes invalid records for review.');
    expect(c.intent).toBe('create_workflow');
    if (c.intent === 'create_workflow') expect(c.description).toMatch(/validates incoming data/);
  });
});

describe('parseCommand — entities and variants', () => {
  it('extracts priority and keeps name casing', () => {
    expect(parseCommand('please create a new project named Apollo Mission with high priority')).toMatchObject({
      intent: 'create_project',
      name: 'Apollo Mission',
      priority: 'high',
    });
  });
  it('rejects nameless project creation', () => {
    expect(parseCommand('create a project').intent).toBe('invalid');
  });
  it('status update', () => {
    expect(parseCommand('Mark Nexus as completed')).toMatchObject({ intent: 'update_project', name: 'Nexus', status: 'completed' });
  });
  it('priority update', () => {
    expect(parseCommand('set priority of Nexus to critical')).toMatchObject({ intent: 'update_project', priority: 'critical' });
  });
  it('delete', () => {
    expect(parseCommand('delete project Nexus')).toMatchObject({ intent: 'delete_project', name: 'Nexus' });
  });
  it('filters projects by status', () => {
    expect(parseCommand('show active projects')).toMatchObject({ intent: 'list_projects', status: 'active' });
  });
  it('run workflow', () => {
    expect(parseCommand('run workflow Daily transaction validation')).toMatchObject({
      intent: 'run_workflow',
      name: 'Daily transaction validation',
    });
  });
  it('start a project is not a workflow run', () => {
    expect(parseCommand('start a new project called Zeta').intent).toBe('create_project');
  });
  it('risk report is a report', () => {
    expect(parseCommand('generate a risk report')).toMatchObject({ intent: 'generate_report', reportType: 'risk' });
  });
  it('open project', () => {
    expect(parseCommand('open project Atlas')).toMatchObject({ intent: 'open_project', name: 'Atlas' });
  });
  it('unknown commands return suggestions', () => {
    const c = parseCommand('make me a sandwich');
    expect(c.intent).toBe('unknown');
    if (c.intent === 'unknown') expect(c.suggestions.length).toBeGreaterThan(0);
  });
  it('empty input', () => expect(parseCommand('   ').intent).toBe('invalid'));
});

describe('extractRange', () => {
  it.each([
    ['last seven days', '7d'],
    ['past 2 weeks', '30d'],
    ['this month', '30d'],
    ['last quarter', '90d'],
    ['all time', 'all'],
    ['last week', '7d'],
  ])('%s → %s', (t, r) => expect(extractRange(t)).toBe(r));
});
