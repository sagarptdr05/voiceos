import { BarChart3, Database, FileText, FolderKanban, Keyboard, LayoutDashboard, Mic, ShieldCheck, Workflow as WorkflowIcon } from 'lucide-react';
import { useCommandCenter } from '../store/CommandCenter';
import { Badge, Card, CardHeader, PageHeader } from '../components/ui/primitives';
import { VOICE_SUPPORTED } from '../hooks/useSpeechRecognition';
import { MOD } from '../components/layout/CommandBar';

const GROUPS: { title: string; commands: string[] }[] = [
  { title: 'Navigation', commands: ['Go to analytics', 'Open the data explorer', 'Open settings', 'Show projects', 'Help me'] },
  { title: 'Projects', commands: ['Create a project called Nexus', 'Create a project called Apollo with high priority', 'Mark Nexus as completed', 'Set priority of Nexus to critical', 'Open project Nexus', 'Show active projects', 'Delete project Nexus'] },
  { title: 'Search & analytics', commands: ['Search for Nexus', 'Show analytics for the last seven days', 'Show workflow analytics for the last 30 days', 'Show project analytics for the last quarter'] },
  { title: 'Workflows', commands: ['Create a workflow that validates incoming data and routes invalid records for review', 'Create a workflow that flags high risk transactions above 0.8 and alerts the risk team by email', 'Run workflow Daily transaction validation'] },
  { title: 'Data & risk', commands: ['Analyze the uploaded dataset', 'Show high-risk transactions', 'Show medium-risk transactions', 'Load the demo dataset'] },
  { title: 'Reports & app', commands: ['Generate an activity report', 'Generate a risk report', 'Generate an executive report for the last 90 days', 'Clear command history', 'Toggle sidebar'] },
];

const MODULES = [
  { icon: LayoutDashboard, title: 'Command Center', text: 'Live metrics, activity, insights and quick actions — all derived from your workspace data.' },
  { icon: FolderKanban, title: 'Projects', text: 'Create, edit, filter, sort and delete projects. Status changes update the dashboard and reports immediately.' },
  { icon: BarChart3, title: 'Analytics', text: 'Activity trends, project statistics, workflow performance and risk distributions with date-range and category filters.' },
  { icon: WorkflowIcon, title: 'Workflows', text: 'Node-based builder. Describe a workflow in words to generate a real graph, then edit, validate and run it as a local simulation.' },
  { icon: Database, title: 'Data Explorer', text: 'Upload a CSV to profile columns, find missing values, filter and sort rows, and analyze risk when a risk_score column exists.' },
  { icon: FileText, title: 'Reports', text: 'Executive, project, workflow, activity, risk and data-quality reports. Print or save as PDF from the browser.' },
];

export default function Help() {
  const { run } = useCommandCenter();
  return (
    <div className="space-y-6">
      <PageHeader title="Help" description="Everything VOICEOS can do, and how to say it. Click any command to run it." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {MODULES.map((m) => (
          <Card key={m.title} className="card-pad">
            <m.icon className="size-4 text-accent" aria-hidden />
            <h2 className="mt-3 text-sm font-semibold">{m.title}</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">{m.text}</p>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader title="Example commands" subtitle="The interpreter is deterministic and runs locally — no API keys, no cloud LLM." />
        <div className="grid gap-6 px-[var(--pad)] pb-[var(--pad)] md:grid-cols-2 xl:grid-cols-3">
          {GROUPS.map((g) => (
            <section key={g.title}>
              <h3 className="eyebrow mb-2">{g.title}</h3>
              <ul className="space-y-1">
                {g.commands.map((c) => (
                  <li key={c}>
                    <button onClick={() => void run(c)} className="w-full rounded-lg px-2.5 py-1.5 text-left text-[13px] text-muted transition hover:bg-white/[0.04] hover:text-fg">
                      “{c}”
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <p className="border-t border-line px-[var(--pad)] py-3 text-xs text-faint">
          Phrasing is flexible: “please open settings”, “take me to the dashboard”, “could you show completed projects” all work. If a command isn’t understood, nothing changes and you’ll get suggestions.
        </p>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Voice compatibility" icon={<Mic className="size-4" />} action={<Badge tone={VOICE_SUPPORTED ? 'ok' : 'warn'}>{VOICE_SUPPORTED ? 'This browser: supported' : 'This browser: not supported'}</Badge>} />
          <div className="space-y-3 px-[var(--pad)] pb-[var(--pad)] text-sm leading-relaxed text-muted">
            <p>Voice input uses the browser’s Web Speech API. It is available in Chrome, Edge and Safari (desktop and iOS). Firefox does not currently ship speech recognition, so the microphone is disabled there.</p>
            <p>Your browser asks for microphone permission the first time. If you deny it, VOICEOS explains what happened and the typed command bar keeps working.</p>
            <p>Note: in Chrome and Edge, the browser vendor’s speech service processes the audio, so recognition needs a network connection. VOICEOS itself never sends your data anywhere.</p>
            <p className="text-faint">Typed commands are always a complete alternative — every feature is reachable without voice.</p>
          </div>
        </Card>
        <Card>
          <CardHeader title="Keyboard shortcuts" icon={<Keyboard className="size-4" />} />
          <dl className="divide-y divide-line px-[var(--pad)] pb-2 text-sm">
            {[
              [[MOD, 'K'], 'Focus the command bar'],
              [['/'], 'Focus the command bar (when not typing)'],
              [[MOD, 'J'], 'Start / stop voice input'],
              [['↑', '↓'], 'Browse command history / suggestions'],
              [['Enter'], 'Run command'],
              [['Esc'], 'Clear input or close dialogs'],
              [[MOD, '.'], 'Toggle the AI Core panel'],
              [[MOD, 'B'], 'Collapse / expand the sidebar'],
              [['Delete'], 'Remove selected workflow node or connection'],
            ].map(([keys, label]) => (
              <div key={label as string} className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-muted">{label as string}</dt>
                <dd className="flex gap-1">{(keys as string[]).map((k) => <kbd key={k} className="kbd">{k}</kbd>)}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card>
          <CardHeader title="Uploading data" icon={<Database className="size-4" />} />
          <ul className="list-disc space-y-2 px-[var(--pad)] pb-[var(--pad)] pl-9 text-sm leading-relaxed text-muted">
            <li>CSV, TSV or delimited .txt files up to 25 MB / 100,000 rows. The first row must be a header.</li>
            <li>Comma, semicolon, tab and pipe delimiters are detected automatically. Quoted fields and escaped quotes are supported.</li>
            <li>Column types (integer, number, boolean, date, text) are inferred; mismatched values are counted as type errors.</li>
            <li>Add a <code className="font-mono text-fg">risk_score</code> column with values from 0 to 1 to enable risk analysis: high ≥ 0.75, medium 0.50–0.75, lower &lt; 0.50. Missing or out-of-range scores are reported as invalid.</li>
            <li>Files are parsed in your browser and never uploaded. Datasets up to ~3.5 MB are kept in browser storage between visits.</li>
          </ul>
        </Card>
        <Card>
          <CardHeader title="Building workflows" icon={<ShieldCheck className="size-4" />} />
          <ul className="list-disc space-y-2 px-[var(--pad)] pb-[var(--pad)] pl-9 text-sm leading-relaxed text-muted">
            <li>Start with a Trigger, then connect nodes left to right by dragging from an output handle to an input handle.</li>
            <li>Condition nodes have two outputs: green (true) and red (false). Validation nodes add a <code className="font-mono text-fg">_valid</code> field you can route on.</li>
            <li>The inspector lists validation errors (missing connections, required settings, cycles). Click one to jump to the node.</li>
            <li>“Run simulation” executes the graph locally against records from your active dataset and records the run. Email and Slack steps are simulated; nothing is sent.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
