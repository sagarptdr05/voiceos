import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Activity, Briefcase, Download, FileBarChart, FileText, FolderKanban, Printer, ShieldAlert, Table2, Trash2, Workflow as WorkflowIcon } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { useRouter } from '../store/Router';
import { useToast } from '../store/Toasts';
import { useConfirm } from '../store/Confirm';
import { Card, CardHeader, DemoBadge, EmptyState, PageHeader, Segmented } from '../components/ui/primitives';
import { Button } from '../components/ui/Button';
import { ReportDocument } from '../components/reports/ReportDocument';
import { buildReport, REPORT_META, reportToMarkdown } from '../lib/reports';
import { cn, downloadText, timeAgo } from '../lib/utils';
import type { RangeKey, ReportType } from '../types';

const TYPES: { type: ReportType; icon: typeof FileText }[] = [
  { type: 'executive', icon: Briefcase },
  { type: 'projects', icon: FolderKanban },
  { type: 'workflows', icon: WorkflowIcon },
  { type: 'activity', icon: Activity },
  { type: 'risk', icon: ShieldAlert },
  { type: 'data-quality', icon: Table2 },
];
const RANGED: ReportType[] = ['executive', 'workflows', 'activity'];

export default function Reports() {
  const store = useStore();
  const { reports, addReport, deleteReport } = store;
  const { query, setQuery } = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [type, setType] = useState<ReportType>('executive');
  const [range, setRange] = useState<RangeKey>('30d');

  const selectedId = query.get('id');
  const report = reports.find((r) => r.id === selectedId) ?? null;

  useEffect(() => {
    if (!selectedId && reports[0]) setQuery({ id: reports[0].id });
  }, [selectedId, reports, setQuery]);

  const generate = () => {
    const r = buildReport(type, range, store);
    addReport(r);
    setQuery({ id: r.id });
    toast.success(`${r.title} generated`, 'Preview below. Print or save as PDF when ready.');
  };

  const print = () => {
    if (!report) return;
    const prev = document.title;
    // Browsers use the document title as the default PDF filename.
    document.title = `${report.title} — ${new Date(report.generatedAt).toISOString().slice(0, 10)}`;
    const restore = () => {
      document.title = prev;
      window.removeEventListener('afterprint', restore);
    };
    window.addEventListener('afterprint', restore);
    window.print();
  };

  const remove = async () => {
    if (!report) return;
    const yes = await confirm({ title: 'Delete this report?', description: 'The saved report snapshot will be removed. You can generate a new one at any time.', confirmLabel: 'Delete report', tone: 'danger' });
    if (!yes) return;
    deleteReport(report.id);
    setQuery({ id: null });
    toast.info('Report deleted');
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Reports" description="Generate snapshots of your workspace, preview them, then print or save as PDF using your browser’s print dialog." />

      <div className="grid gap-6 xl:grid-cols-[340px_1fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader title="New report" subtitle="Built from current application state" icon={<FileBarChart className="size-4" />} />
            <div className="space-y-4 px-[var(--pad)] pb-[var(--pad)]">
              <div role="radiogroup" aria-label="Report type" className="grid grid-cols-2 gap-2">
                {TYPES.map(({ type: t, icon: Icon }) => (
                  <button
                    key={t}
                    role="radio"
                    aria-checked={type === t}
                    onClick={() => setType(t)}
                    className={cn('rounded-xl border p-3 text-left transition', type === t ? 'border-accent/50 bg-accent/[0.06]' : 'border-line bg-surface-2/50 hover:border-line-strong')}
                  >
                    <Icon className={cn('size-4', type === t ? 'text-accent' : 'text-faint')} aria-hidden />
                    <p className="mt-2 text-[13px] font-medium leading-tight">{REPORT_META[t].title}</p>
                  </button>
                ))}
              </div>
              <p className="text-xs leading-relaxed text-muted">{REPORT_META[type].description}</p>
              {RANGED.includes(type) ? (
                <div>
                  <p className="label">Period</p>
                  <Segmented label="Report period" value={range} onChange={setRange} options={[{ value: '7d', label: '7 days' }, { value: '30d', label: '30 days' }, { value: '90d', label: '90 days' }, { value: 'all', label: 'All' }]} />
                </div>
              ) : (
                <p className="text-xs text-faint">This report reflects the current state (no date range).</p>
              )}
              <Button variant="primary" className="w-full justify-center" onClick={generate}>
                Generate report
              </Button>
              <p className="text-[11px] text-faint">Or say “generate an activity report”.</p>
            </div>
          </Card>

          <Card>
            <CardHeader title="Generated reports" subtitle={`${reports.length} saved`} />
            {reports.length === 0 ? (
              <p className="px-[var(--pad)] pb-[var(--pad)] text-sm text-faint">None yet.</p>
            ) : (
              <ul className="max-h-80 space-y-0.5 overflow-y-auto px-2 pb-2">
                {reports.map((r) => (
                  <li key={r.id}>
                    <button
                      onClick={() => setQuery({ id: r.id })}
                      aria-current={r.id === selectedId}
                      className={cn('flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition', r.id === selectedId ? 'bg-white/[0.06] text-fg' : 'text-muted hover:bg-white/[0.03]')}
                    >
                      <FileText className="size-3.5 shrink-0 text-faint" aria-hidden />
                      <span className="flex-1 truncate">{r.title}</span>
                      <span className="shrink-0 text-[11px] text-faint">{timeAgo(r.generatedAt)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card className="min-w-0 overflow-hidden">
          {report ? (
            <>
              <div className="flex flex-wrap items-center gap-2 border-b border-line px-[var(--pad)] py-3">
                <div className="mr-auto min-w-0">
                  <p className="flex items-center gap-2 truncate text-sm font-medium">{report.title} {report.containsDemoData && <DemoBadge />}</p>
                  <p className="text-xs text-faint">Preview · {report.rangeLabel}</p>
                </div>
                <Button size="sm" variant="ghost" icon={<Trash2 className="size-3.5" />} onClick={() => void remove()}>Delete</Button>
                <Button size="sm" variant="outline" icon={<Download className="size-3.5" />} onClick={() => downloadText(`${report.title.toLowerCase().replace(/\s+/g, '-')}-${report.generatedAt.slice(0, 10)}.md`, reportToMarkdown(report), 'text/markdown')}>
                  Markdown
                </Button>
                <Button size="sm" variant="primary" icon={<Printer className="size-3.5" />} onClick={print}>Print / Save PDF</Button>
              </div>
              <div className="max-h-[calc(100dvh-16rem)] overflow-y-auto bg-[#e9ebee] p-3 sm:p-6">
                <div className="rounded-sm bg-white p-6 shadow-xl shadow-black/30 sm:p-10">
                  <ReportDocument report={report} />
                </div>
              </div>
              {createPortal(
                <div id="report-print-root">
                  <ReportDocument report={report} />
                </div>,
                document.body,
              )}
            </>
          ) : (
            <EmptyState
              icon={<FileText className="size-5" />}
              title="No report selected"
              description="Pick a report type and generate one. It will appear here as a printable preview."
              action={<Button variant="primary" onClick={generate}>Generate {REPORT_META[type].title}</Button>}
              className="py-24"
            />
          )}
        </Card>
      </div>
    </div>
  );
}
