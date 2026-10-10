import { useState } from 'react';
import { Database, Download, Mic, Palette, RotateCcw, SlidersHorizontal, Trash2, User } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { useConfirm } from '../store/Confirm';
import { useToast } from '../store/Toasts';
import { useRouter } from '../store/Router';
import { Badge, Card, CardHeader, Field, PageHeader, Segmented, Toggle } from '../components/ui/primitives';
import { Button } from '../components/ui/Button';
import { VOICE_SUPPORTED } from '../hooks/useSpeechRecognition';
import { cn, downloadText } from '../lib/utils';
import type { AccentName } from '../types';

const ACCENTS: { value: AccentName; label: string; color: string }[] = [
  { value: 'teal', label: 'Teal', color: '#4fd1b5' },
  { value: 'violet', label: 'Violet', color: '#a78bfa' },
  { value: 'amber', label: 'Amber', color: '#f5b454' },
  { value: 'blue', label: 'Blue', color: '#6aa7ff' },
];

const LANGUAGES = [
  ['en-US', 'English (US)'],
  ['en-GB', 'English (UK)'],
  ['en-IN', 'English (India)'],
  ['en-AU', 'English (Australia)'],
  ['es-ES', 'Spanish (Spain) — commands are English-only'],
  ['de-DE', 'German — commands are English-only'],
  ['fr-FR', 'French — commands are English-only'],
  ['hi-IN', 'Hindi — commands are English-only'],
] as const;

export default function SettingsPage() {
  const store = useStore();
  const { settings, updateSettings, projects, workflows, activity, commands, reports, analysisRuns, notifications, dataset, storageOk } = store;
  const confirm = useConfirm();
  const toast = useToast();
  const { navigate } = useRouter();
  const [name, setName] = useState(settings.userName);
  const [nameErr, setNameErr] = useState<string | null>(null);

  const saveName = () => {
    const n = name.trim();
    if (!n) return setNameErr('Name cannot be empty.');
    if (n.length > 40) return setNameErr('Keep it under 40 characters.');
    setNameErr(null);
    updateSettings({ userName: n });
    toast.success('Display name updated');
  };

  const demoCount = projects.filter((p) => p.isDemo).length + workflows.filter((w) => w.isDemo).length;
  const userCount = projects.filter((p) => !p.isDemo).length + workflows.filter((w) => !w.isDemo).length;

  const exportBackup = () => {
    const data = {
      app: 'VOICEOS',
      version: 1,
      exportedAt: new Date().toISOString(),
      settings,
      projects,
      workflows,
      activity,
      commands,
      reports,
      analysisRuns,
      notifications,
      dataset: dataset ? { name: dataset.name, source: dataset.source, rows: dataset.rows.length, columns: dataset.columns } : null,
    };
    downloadText(`voiceos-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2), 'application/json');
    toast.success('Backup downloaded', 'Contains your workspace as JSON (dataset rows excluded).');
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description={storageOk ? 'Preferences save automatically in this browser.' : 'Browser storage is unavailable — settings apply only to this session.'} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Profile" icon={<User className="size-4" />} />
          <div className="px-[var(--pad)] pb-[var(--pad)]">
            <form onSubmit={(e) => { e.preventDefault(); saveName(); }} className="flex items-end gap-2">
              <div className="flex-1">
                <Field label="Display name" htmlFor="set-name" error={nameErr ?? undefined}>
                  <input id="set-name" className="input" value={name} onChange={(e) => { setName(e.target.value); setNameErr(null); }} aria-invalid={!!nameErr} maxLength={60} />
                </Field>
              </div>
              <Button type="submit" variant="secondary" disabled={name.trim() === settings.userName}>Save</Button>
            </form>
          </div>
        </Card>

        <Card>
          <CardHeader title="Appearance" subtitle="VOICEOS uses a dark theme; choose the accent and density." icon={<Palette className="size-4" />} />
          <div className="space-y-4 px-[var(--pad)] pb-[var(--pad)]">
            <div>
              <p className="label">Accent color</p>
              <div role="radiogroup" aria-label="Accent color" className="flex gap-2">
                {ACCENTS.map((a) => (
                  <button
                    key={a.value}
                    role="radio"
                    aria-checked={settings.accent === a.value}
                    onClick={() => updateSettings({ accent: a.value })}
                    className={cn('flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition', settings.accent === a.value ? 'border-line-strong bg-surface-3 text-fg' : 'border-line text-muted hover:text-fg')}
                  >
                    <span className="size-3 rounded-full" style={{ background: a.color }} aria-hidden />
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-6">
              <div>
                <p className="label">Density</p>
                <Segmented label="Density" value={settings.density} onChange={(v) => updateSettings({ density: v })} options={[{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }]} />
              </div>
              <div>
                <p className="label">Motion</p>
                <Segmented label="Motion" value={settings.motion} onChange={(v) => updateSettings({ motion: v })} options={[{ value: 'system', label: 'System' }, { value: 'reduced', label: 'Reduced' }, { value: 'full', label: 'Full' }]} />
              </div>
            </div>
            <Toggle label="High contrast borders & text" description="Increases contrast of secondary text and dividers." checked={settings.highContrast} onChange={(v) => updateSettings({ highContrast: v })} />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Voice"
            icon={<Mic className="size-4" />}
            action={<Badge tone={VOICE_SUPPORTED ? 'ok' : 'warn'}>{VOICE_SUPPORTED ? 'Supported in this browser' : 'Not supported in this browser'}</Badge>}
          />
          <div className="divide-y divide-line px-[var(--pad)] pb-2">
            <Toggle label="Enable voice input" description="Shows the microphone in the command bar and dashboard." checked={settings.voice.enabled} onChange={(v) => updateSettings({ voice: { ...settings.voice, enabled: v } })} />
            <Toggle label="Run commands immediately" description="Off: the transcript is placed in the command bar so you can review it first." checked={settings.voice.autoExecute} onChange={(v) => updateSettings({ voice: { ...settings.voice, autoExecute: v } })} disabled={!settings.voice.enabled} />
            <Toggle label="Spoken responses" description="Reads results aloud with the browser’s speech synthesis after voice commands." checked={settings.voice.spokenFeedback} onChange={(v) => updateSettings({ voice: { ...settings.voice, spokenFeedback: v } })} disabled={!settings.voice.enabled} />
            <div className="py-3">
              <Field label="Recognition language" htmlFor="set-lang" hint="The command interpreter understands English phrasing.">
                <select id="set-lang" className="input" value={settings.voice.language} onChange={(e) => updateSettings({ voice: { ...settings.voice, language: e.target.value } })} disabled={!settings.voice.enabled}>
                  {LANGUAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </Field>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Commands" icon={<SlidersHorizontal className="size-4" />} />
          <div className="divide-y divide-line px-[var(--pad)] pb-2">
            <Toggle label="Confirm destructive commands" description="Ask before “delete project …” removes anything." checked={settings.commands.confirmDestructive} onChange={(v) => updateSettings({ commands: { ...settings.commands, confirmDestructive: v } })} />
            <Toggle label="Show command suggestions" description="Autocomplete while typing in the command bar." checked={settings.commands.showSuggestions} onChange={(v) => updateSettings({ commands: { ...settings.commands, showSuggestions: v } })} />
            <Toggle label="Open new projects after creating" description="Navigate to the project page after “create a project …”." checked={settings.commands.navigateAfterCreate} onChange={(v) => updateSettings({ commands: { ...settings.commands, navigateAfterCreate: v } })} />
            <div className="flex items-center justify-between py-3">
              <div>
                <p className="text-sm">Command history</p>
                <p className="text-xs text-muted">{commands.length} saved command{commands.length === 1 ? '' : 's'}</p>
              </div>
              <Button size="sm" variant="outline" disabled={!commands.length} onClick={() => { store.clearCommands(); toast.success('Command history cleared'); }}>Clear history</Button>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader title="Data" subtitle="Everything is stored locally in this browser’s localStorage. Nothing is sent to a server." icon={<Database className="size-4" />} />
        <div className="grid gap-4 px-[var(--pad)] pb-[var(--pad)] md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-line bg-surface-2/50 p-4">
            <p className="text-sm font-medium">Export backup</p>
            <p className="mt-1 text-xs text-muted">Download projects, workflows, activity, reports and settings as JSON.</p>
            <Button size="sm" variant="outline" className="mt-3" icon={<Download className="size-3.5" />} onClick={exportBackup}>Download JSON</Button>
          </div>
          <div className="rounded-xl border border-line bg-surface-2/50 p-4">
            <p className="text-sm font-medium">Remove demo data</p>
            <p className="mt-1 text-xs text-muted">Deletes {demoCount} demo project/workflow record{demoCount === 1 ? '' : 's'}, demo activity and the demo dataset. Keeps your {userCount} record{userCount === 1 ? '' : 's'}.</p>
            <Button
              size="sm"
              variant="outline"
              className="mt-3"
              icon={<Trash2 className="size-3.5" />}
              disabled={demoCount === 0 && dataset?.source !== 'demo' && !activity.some((a) => a.isDemo)}
              onClick={async () => {
                const yes = await confirm({ title: 'Remove all demo data?', description: 'Demo projects, workflows, activity, reports and the demo dataset will be deleted. Records you created are kept.', confirmLabel: 'Remove demo data', tone: 'danger' });
                if (yes) {
                  store.removeDemoData();
                  toast.success('Demo data removed', 'Your own records were kept.');
                }
              }}
            >
              Remove demo data
            </Button>
          </div>
          <div className="rounded-xl border border-line bg-surface-2/50 p-4">
            <p className="text-sm font-medium">Reset to demo workspace</p>
            <p className="mt-1 text-xs text-muted">Deletes everything, then restores the original demo data.</p>
            <Button
              size="sm"
              variant="outline"
              className="mt-3"
              icon={<RotateCcw className="size-3.5" />}
              onClick={async () => {
                const yes = await confirm({ title: 'Reset the workspace?', description: 'All projects, workflows, activity, reports, command history and uploaded data will be permanently deleted and replaced with demo data.', confirmLabel: 'Reset workspace', tone: 'danger', requireText: 'RESET' });
                if (yes) {
                  store.resetToDemo();
                  toast.success('Workspace reset to demo data');
                  navigate('/');
                }
              }}
            >
              Reset to demo
            </Button>
          </div>
          <div className="rounded-xl border border-danger/25 bg-danger/[0.03] p-4">
            <p className="text-sm font-medium text-danger">Erase everything</p>
            <p className="mt-1 text-xs text-muted">Start with a completely empty workspace and default settings.</p>
            <Button
              size="sm"
              variant="danger"
              className="mt-3"
              icon={<Trash2 className="size-3.5" />}
              onClick={async () => {
                const yes = await confirm({ title: 'Erase all data?', description: 'Every project, workflow, report, activity record, command and dataset in this browser will be permanently deleted. This cannot be undone.', confirmLabel: 'Erase everything', tone: 'danger', requireText: 'ERASE' });
                if (yes) {
                  store.clearEverything();
                  toast.success('Workspace erased', 'You are starting fresh.');
                  navigate('/');
                }
              }}
            >
              Erase all data
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
