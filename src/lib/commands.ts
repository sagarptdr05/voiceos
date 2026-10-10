// Deterministic natural-language command interpreter.
// Pure functions only: parsing produces a typed command; execution lives in hooks/useCommandExecutor.
import type { Priority, ProjectStatus, RangeKey, ReportType } from '../types';
import { similarity } from './utils';

export type PageKey = 'dashboard' | 'projects' | 'analytics' | 'workflows' | 'data' | 'reports' | 'settings' | 'help';
export type AnalyticsCategory = 'all' | 'project' | 'workflow' | 'command' | 'data' | 'report';
export type RiskLevel = 'high' | 'medium' | 'low';

export type ParsedCommand =
  | { intent: 'navigate'; page: PageKey }
  | { intent: 'create_project'; name: string; priority?: Priority; status?: ProjectStatus; description?: string }
  | { intent: 'delete_project'; name: string }
  | { intent: 'update_project'; name: string; status?: ProjectStatus; priority?: Priority; progress?: number }
  | { intent: 'list_projects'; status?: ProjectStatus }
  | { intent: 'open_project'; name: string }
  | { intent: 'search'; query: string }
  | { intent: 'show_analytics'; range?: RangeKey; category?: AnalyticsCategory }
  | { intent: 'create_workflow'; description: string; name?: string }
  | { intent: 'run_workflow'; name?: string }
  | { intent: 'analyze_dataset' }
  | { intent: 'load_demo_dataset' }
  | { intent: 'show_risk'; level: RiskLevel }
  | { intent: 'generate_report'; reportType: ReportType; range?: RangeKey }
  | { intent: 'help' }
  | { intent: 'clear_history' }
  | { intent: 'toggle_panel'; panel: 'sidebar' | 'ai' }
  | { intent: 'invalid'; message: string; suggestions: string[] }
  | { intent: 'unknown'; suggestions: string[] };

export const EXAMPLE_COMMANDS: string[] = [
  'Go to analytics',
  'Create a project called Nexus',
  'Show projects',
  'Search for Nexus',
  'Show analytics for the last seven days',
  'Create a workflow that validates incoming data and routes invalid records for review',
  'Open the data explorer',
  'Analyze the uploaded dataset',
  'Show high-risk transactions',
  'Generate an activity report',
  'Open settings',
  'Help me',
  'Show active projects',
  'Mark Nexus as completed',
  'Delete project Nexus',
  'Run workflow Daily transaction validation',
  'Generate a risk report',
  'Load the demo dataset',
  'Open project Atlas Data Platform',
];

export const PAGE_ALIASES: [RegExp, PageKey][] = [
  [/^(the\s+)?(dashboard|home|command center|overview|main( page)?|start)$/, 'dashboard'],
  [/^(the\s+|my\s+|all\s+)?projects?( page| list)?$/, 'projects'],
  [/^(the\s+)?(analytics|insights|metrics|stats|statistics|charts)( page| dashboard)?$/, 'analytics'],
  [/^(the\s+)?(workflows?|workflow builder|builder|automations?|pipelines?)( page| editor)?$/, 'workflows'],
  [/^(the\s+)?(data explorer|data|explorer|datasets?|csv( explorer)?|transactions?)( page)?$/, 'data'],
  [/^(the\s+)?(reports?|reporting)( page)?$/, 'reports'],
  [/^(the\s+)?(settings|preferences|config(uration)?|options)( page)?$/, 'settings'],
  [/^(the\s+)?(help|docs|documentation|guide|commands)( page)?$/, 'help'],
];

const NUMBER_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fourteen: 14, fifteen: 15, twenty: 20, thirty: 30, sixty: 60, ninety: 90,
};

const STATUS_WORDS: [RegExp, ProjectStatus][] = [
  [/\b(completed?|done|finished|closed)\b/, 'completed'],
  [/\b(on[- ]hold|paused|blocked)\b/, 'on-hold'],
  [/\b(active|in progress|in-progress|started|ongoing)\b/, 'active'],
  [/\b(planning|planned|not started|draft)\b/, 'planning'],
];

export function normalize(input: string): string {
  return input
    .toLowerCase()
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[.!?]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(hey |ok |okay )?(voice ?os[, ]+)?/, '')
    .replace(/^(please |kindly )/, '')
    .replace(/^(can|could|would|will) you (please )?/, '')
    .replace(/^(i want to|i'd like to|i would like to|i need to|let's|lets|let us)\s+/, '')
    .replace(/\s+please$/, '')
    .trim();
}

function toNum(w: string): number | null {
  if (/^\d+$/.test(w)) return Number(w);
  return NUMBER_WORDS[w] ?? null;
}

/** Extract a date range: "last seven days", "past 2 weeks", "this month", "last quarter", "all time". */
export function extractRange(text: string): RangeKey | undefined {
  if (/\b(all[- ]time|everything|ever|all dates)\b/.test(text)) return 'all';
  if (/\b(quarter|three months|3 months)\b/.test(text)) return '90d';
  const m = text.match(/\b(?:last|past|previous|recent|over the last|in the last)\s+(\d+|[a-z]+)?\s*(day|week|month|year)s?\b/);
  if (m) {
    const n = m[1] ? toNum(m[1]) ?? 1 : 1;
    const days = m[2] === 'day' ? n : m[2] === 'week' ? n * 7 : m[2] === 'month' ? n * 30 : n * 365;
    return days <= 7 ? '7d' : days <= 30 ? '30d' : days <= 90 ? '90d' : 'all';
  }
  if (/\b(this|past|last) week\b|\bweekly\b|\btoday\b|\byesterday\b/.test(text)) return '7d';
  if (/\b(this|past|last) month\b|\bmonthly\b/.test(text)) return '30d';
  return undefined;
}

function extractPriority(text: string): Priority | undefined {
  const m = text.match(/\b(low|medium|normal|high|critical|urgent)\s*(?:-|\s)?priority\b|\bpriority\s*(?:of|to|is|=|:)?\s*(low|medium|normal|high|critical|urgent)\b/);
  const w = m?.[1] ?? m?.[2];
  if (!w) return undefined;
  if (w === 'normal') return 'medium';
  if (w === 'urgent') return 'critical';
  return w as Priority;
}

function extractStatus(text: string): ProjectStatus | undefined {
  for (const [re, s] of STATUS_WORDS) if (re.test(text)) return s;
  return undefined;
}

/** Recover the user's original casing for a substring found in the normalized text. */
function originalCase(raw: string, lowerFragment: string): string {
  const idx = raw.toLowerCase().indexOf(lowerFragment);
  return idx >= 0 ? raw.slice(idx, idx + lowerFragment.length) : lowerFragment;
}

function cleanName(s: string): string {
  return s
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/[.!?,;:]+$/, '')
    .trim();
}

function extractCalled(text: string): string | undefined {
  const quoted = text.match(/["“]([^"”]{1,80})["”]/);
  if (quoted) return quoted[1].trim();
  const m = text.match(/\b(?:called|named|titled|name it|call it)\s+(.+?)(?=\s+(?:with|that|which|and set|priority|status|description|described as|for the|due)\b|$)/i);
  return m ? cleanName(m[1]) : undefined;
}

function suggest(raw: string, n = 3): string[] {
  const s = normalize(raw);
  return [...EXAMPLE_COMMANDS]
    .map((c) => ({ c, score: similarity(s, c) + (c.toLowerCase().split(' ').some((w) => w.length > 3 && s.includes(w)) ? 0.25 : 0) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((x) => x.c);
}

export function matchPage(fragment: string): PageKey | undefined {
  const f = fragment.trim().replace(/^(to|the)\s+/, '');
  for (const [re, page] of PAGE_ALIASES) if (re.test(f)) return page;
  return undefined;
}

export function parseCommand(rawInput: string): ParsedCommand {
  const raw = rawInput.trim();
  const text = normalize(raw);
  if (!text) return { intent: 'invalid', message: 'Say or type a command to get started.', suggestions: EXAMPLE_COMMANDS.slice(0, 3) };

  // Help
  if (/^(help( me)?|what can (you|i) (do|say)|show (me )?(the )?commands|list commands|how does this work|how do i use this|commands|\?)$/.test(text))
    return { intent: 'help' };

  // History / panels
  if (/^clear (the )?(command )?history$/.test(text)) return { intent: 'clear_history' };
  const toggle = text.match(/^(toggle|collapse|expand|hide|show|open|close)\s+(the\s+)?(sidebar|navigation|nav|ai core|ai panel|assistant( panel)?|core panel)$/);
  if (toggle) return { intent: 'toggle_panel', panel: /side|nav/.test(toggle[3]) ? 'sidebar' : 'ai' };

  // Workflows: create
  const wf = text.match(/^(?:create|build|make|generate|design|set up|setup|new|add)\s+(?:me\s+)?(?:a\s+|an\s+)?(?:new\s+)?(?:automated\s+)?(?:workflow|automation|pipeline)\b(.*)$/);
  if (wf) {
    const rest = wf[1].trim();
    const name = extractCalled(raw);
    const desc = rest
      .replace(/\b(?:called|named|titled)\s+("[^"]*"|'[^']*'|\S+(?:\s+\S+)?)/, '')
      .replace(/^(that|which|to|for|where|:|-)\s*/, '')
      .trim();
    if (!desc && !name)
      return {
        intent: 'invalid',
        message: 'Describe what the workflow should do, e.g. "create a workflow that validates incoming data and routes invalid records for review".',
        suggestions: ['Create a workflow that validates incoming data and routes invalid records for review'],
      };
    return { intent: 'create_workflow', description: desc ? originalCase(raw, desc) : name ?? '', name };
  }

  // Workflows: run
  const run = text.match(/^(run|execute|simulate|start|test|trigger)\s+(?:the\s+)?(?:workflow\s+)?(.*?)(?:\s+workflow)?$/);
  if (run) {
    const mentionsWorkflow = /\b(workflow|automation|pipeline)s?\b/.test(text);
    const plainRunVerb = /^(run|execute|simulate)$/.test(run[1]) && !/\b(report|analy|project|data|search)/.test(text);
    if (mentionsWorkflow || plainRunVerb) {
      const name = cleanName(run[2].replace(/^(workflow|the workflow)\s*/, ''));
      return { intent: 'run_workflow', name: name ? originalCase(raw, name) : undefined };
    }
  }

  // Projects: open a specific project
  const op = text.match(/^(?:open|view|show|go to|display)\s+(?:me\s+)?(?:the\s+)?project\s+(?:called\s+|named\s+)?(.+)$/);
  if (op) return { intent: 'open_project', name: originalCase(raw, cleanName(op[1])) };

  // Projects: create
  const cp = text.match(/^(?:create|add|make|start|new|set up|setup)\s+(?:a\s+|an\s+)?(?:new\s+)?project\b(.*)$/);
  if (cp) {
    let name = extractCalled(raw);
    if (!name) {
      const rest = cleanName(cp[1].replace(/^\s*(for|:|-)\s*/, '').split(/\s+(?:with|priority|that|which|and)\b/)[0] ?? '');
      if (rest) name = originalCase(raw, rest);
    }
    if (!name)
      return {
        intent: 'invalid',
        message: 'Which name should the project have? Try "create a project called Nexus".',
        suggestions: ['Create a project called Nexus'],
      };
    const descM = raw.match(/\b(?:description|described as|about)\s*[:-]?\s*(.{3,})$/i);
    const statusM = text.match(/\bstatus\s*(?:of|to|is|=|:)?\s*([a-z -]+)$/);
    return {
      intent: 'create_project',
      name: name.slice(0, 80),
      priority: extractPriority(text),
      status: statusM ? extractStatus(statusM[1]) : undefined,
      description: descM ? descM[1].trim() : undefined,
    };
  }

  // Projects: delete
  const dp = text.match(/^(?:delete|remove|archive|drop|destroy)\s+(?:the\s+)?project\s+(?:called\s+|named\s+)?(.+)$/) ??
    text.match(/^(?:delete|remove)\s+(?:the\s+)?(.+?)\s+project$/);
  if (dp) return { intent: 'delete_project', name: originalCase(raw, cleanName(dp[1])) };

  // Projects: update (status / priority / progress)
  const up = text.match(/^(?:mark|set|move|change|update)\s+(?:the\s+)?(?:project\s+)?(.+?)\s+(?:as|to|status to|to status)\s+(.+)$/);
  if (up && !/^(priority|progress)/.test(up[1])) {
    const status = extractStatus(up[2]);
    const pr = /priority/.test(up[2]) ? extractPriority(up[2]) : extractPriority(`${up[2]} priority`);
    const pg = up[2].match(/(\d{1,3})\s*%/);
    if (status || pr || pg)
      return {
        intent: 'update_project',
        name: originalCase(raw, cleanName(up[1].replace(/\s+(priority|progress)$/, ''))),
        status,
        priority: status ? undefined : pr,
        progress: pg ? Math.min(100, Number(pg[1])) : undefined,
      };
  }
  const upPr = text.match(/^(?:set|change|update)\s+(?:the\s+)?(priority|progress)\s+(?:of|for)\s+(?:project\s+)?(.+?)\s+to\s+(.+)$/);
  if (upPr) {
    const name = originalCase(raw, cleanName(upPr[2]));
    if (upPr[1] === 'priority') {
      const p = extractPriority(`${upPr[3]} priority`);
      if (p) return { intent: 'update_project', name, priority: p };
    } else {
      const n = parseInt(upPr[3], 10);
      if (Number.isFinite(n)) return { intent: 'update_project', name, progress: Math.max(0, Math.min(100, n)) };
    }
  }

  // Risk
  const risk = text.match(/\b(high|medium|moderate|low|lower)[- ]risk\b/);
  if (risk && /(show|list|find|display|view|see|filter|get|open|which|what|transactions?|records?)/.test(text) && !/report/.test(text)) {
    const lvl = risk[1] === 'moderate' ? 'medium' : risk[1] === 'lower' ? 'low' : (risk[1] as RiskLevel);
    return { intent: 'show_risk', level: lvl };
  }
  if (/^(show|list|find|display|view)\s+(the\s+)?(flagged|risky|suspicious)\s+(transactions|records)/.test(text))
    return { intent: 'show_risk', level: 'high' };

  // Reports
  const rp = text.match(/^(?:generate|create|make|build|produce|prepare|run|give me|get|print|export)\s+(?:me\s+)?(?:an?\s+|the\s+)?(.*?)\s*report\b(.*)$/);
  if (rp) {
    const kind = `${rp[1]} ${rp[2]}`;
    let reportType: ReportType = 'executive';
    if (/activit/.test(kind)) reportType = 'activity';
    else if (/project/.test(kind)) reportType = 'projects';
    else if (/workflow|automation/.test(kind)) reportType = 'workflows';
    else if (/risk|transaction|fraud/.test(kind)) reportType = 'risk';
    else if (/quality|dataset|data/.test(kind)) reportType = 'data-quality';
    return { intent: 'generate_report', reportType, range: extractRange(text) };
  }

  // Data
  if (/^(load|use|restore|reset to|switch to)\s+(the\s+)?(demo|sample|synthetic)\s+(data|dataset|transactions)/.test(text))
    return { intent: 'load_demo_dataset' };
  if (/^(analy[sz]e|profile|scan|inspect|process|run analysis on|check)\b.*\b(data|dataset|file|csv|transactions|upload(ed)?)\b/.test(text) || /^analy[sz]e( it| this)?$/.test(text))
    return { intent: 'analyze_dataset' };

  // Analytics with filters
  if (/\b(analytics|metrics|stats|statistics|trends|performance|insights)\b/.test(text) && !/^(search|find)/.test(text)) {
    const range = extractRange(text);
    let category: AnalyticsCategory | undefined;
    if (/\bproject/.test(text)) category = 'project';
    else if (/\bworkflow/.test(text)) category = 'workflow';
    else if (/\bcommand|voice/.test(text)) category = 'command';
    else if (/\breport/.test(text)) category = 'report';
    else if (/\bdata\b|dataset/.test(text)) category = 'data';
    if (range || category || /^(show|open|go|view|display|see|navigate|take|switch)/.test(text) || matchPage(text))
      return { intent: 'show_analytics', range, category };
  }

  // Search
  const sr = text.match(/^(?:search|find|look up|lookup|look for|locate)\s+(?:for\s+)?(?:the\s+)?(.+)$/);
  if (sr) {
    const q = cleanName(sr[1]);
    if (!q) return { intent: 'invalid', message: 'What should I search for?', suggestions: ['Search for Nexus'] };
    return { intent: 'search', query: originalCase(raw, q) };
  }

  // Project list
  const lp = text.match(/^(?:show|list|display|view|open|see|get)\s+(?:me\s+)?(?:all\s+|my\s+|the\s+)?(?:of\s+)?(?:the\s+)?(active|completed|planning|on[- ]hold|paused|done|finished)?\s*projects?$/);
  if (lp) return { intent: 'list_projects', status: lp[1] ? extractStatus(lp[1]) : undefined };

  // Navigation
  const nav = text.match(/^(?:go to|go|open|show( me)?|navigate to|take me to|switch to|view|display|bring up|jump to|visit)\s+(?:up\s+)?(.+)$/);
  if (nav) {
    const page = matchPage(nav[2]);
    if (page) return { intent: 'navigate', page };
  }
  const bare = matchPage(text);
  if (bare) return { intent: 'navigate', page: bare };

  return { intent: 'unknown', suggestions: suggest(raw) };
}

export const PAGE_TITLES: Record<PageKey, string> = {
  dashboard: 'Command Center',
  projects: 'Projects',
  analytics: 'Analytics',
  workflows: 'Workflows',
  data: 'Data Explorer',
  reports: 'Reports',
  settings: 'Settings',
  help: 'Help',
};
