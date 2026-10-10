import { useEffect, useMemo, useState } from 'react';
import { FileText, FolderKanban, Search as SearchIcon, Table2, Workflow as WorkflowIcon } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { useRouter } from '../store/Router';
import { Badge, Card, CardHeader, DemoBadge, EmptyState, PageHeader } from '../components/ui/primitives';
import { STATUS_META } from '../components/projects/meta';
import { fmtNumber, timeAgo } from '../lib/utils';

function Highlight({ text, q }: { text: string; q: string }) {
  if (!q) return <>{text}</>;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded bg-accent/20 px-0.5 text-fg">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

export default function Search() {
  const { projects, workflows, reports, dataset } = useStore();
  const { query, setQuery, navigate } = useRouter();
  const q = query.get('q') ?? '';
  const [draft, setDraft] = useState(q);
  useEffect(() => setDraft(q), [q]);
  const s = q.trim().toLowerCase();

  const res = useMemo(() => {
    if (!s) return null;
    const ps = projects.filter((p) => `${p.name} ${p.description} ${p.tags.join(' ')} ${p.owner}`.toLowerCase().includes(s));
    const ws = workflows.filter((w) => `${w.name} ${w.description} ${w.nodes.map((n) => n.data.label).join(' ')}`.toLowerCase().includes(s));
    const rs = reports.filter((r) => `${r.title} ${r.subtitle}`.toLowerCase().includes(s));
    const rows = dataset ? dataset.rows.filter((r) => dataset.columns.some((c) => (r[c] ?? '').toLowerCase().includes(s))) : [];
    return { ps, ws, rs, rows };
  }, [s, projects, workflows, reports, dataset]);

  const total = res ? res.ps.length + res.ws.length + res.rs.length + res.rows.length : 0;

  return (
    <div className="space-y-6">
      <PageHeader title="Search" description={q ? `${fmtNumber(total)} result${total === 1 ? '' : 's'} for “${q}”` : 'Search projects, workflows, reports and the active dataset.'} />
      <form onSubmit={(e) => { e.preventDefault(); setQuery({ q: draft.trim() || null }); }} className="relative max-w-xl">
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" aria-hidden />
        <input value={draft} onChange={(e) => setDraft(e.target.value)} className="input !h-11 !pl-10" placeholder="Search everything…" aria-label="Search query" autoFocus />
      </form>

      {!res ? (
        <EmptyState icon={<SearchIcon className="size-5" />} title="Type to search" description="Or say “search for Nexus”." />
      ) : total === 0 ? (
        <EmptyState icon={<SearchIcon className="size-5" />} title={`No results for “${q}”`} description="Try a shorter or different term." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {res.ps.length > 0 && (
            <Card>
              <CardHeader title={`Projects (${res.ps.length})`} icon={<FolderKanban className="size-4" />} />
              <ul className="divide-y divide-line px-[var(--pad)] pb-2">
                {res.ps.map((p) => (
                  <li key={p.id}>
                    <button onClick={() => navigate(`/projects/${p.id}`)} className="w-full py-3 text-left">
                      <p className="flex items-center gap-2 text-sm font-medium"><Highlight text={p.name} q={q} /> {p.isDemo && <DemoBadge />} <Badge tone={STATUS_META[p.status].tone}>{STATUS_META[p.status].label}</Badge></p>
                      <p className="mt-0.5 line-clamp-1 text-xs text-muted"><Highlight text={p.description} q={q} /></p>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {res.ws.length > 0 && (
            <Card>
              <CardHeader title={`Workflows (${res.ws.length})`} icon={<WorkflowIcon className="size-4" />} />
              <ul className="divide-y divide-line px-[var(--pad)] pb-2">
                {res.ws.map((w) => (
                  <li key={w.id}>
                    <button onClick={() => navigate(`/workflows/${w.id}`)} className="w-full py-3 text-left">
                      <p className="text-sm font-medium"><Highlight text={w.name} q={q} /></p>
                      <p className="mt-0.5 text-xs text-muted">{w.nodes.length} nodes · edited {timeAgo(w.updatedAt)}</p>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {res.rs.length > 0 && (
            <Card>
              <CardHeader title={`Reports (${res.rs.length})`} icon={<FileText className="size-4" />} />
              <ul className="divide-y divide-line px-[var(--pad)] pb-2">
                {res.rs.map((r) => (
                  <li key={r.id}>
                    <button onClick={() => navigate(`/reports?id=${r.id}`)} className="w-full py-3 text-left text-sm">
                      <Highlight text={r.title} q={q} /> <span className="text-xs text-faint">· {timeAgo(r.generatedAt)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {res.rows.length > 0 && dataset && (
            <Card>
              <CardHeader title={`Dataset rows (${fmtNumber(res.rows.length)})`} subtitle={dataset.name} icon={<Table2 className="size-4" />} />
              <ul className="divide-y divide-line px-[var(--pad)] pb-2">
                {res.rows.slice(0, 8).map((r, i) => (
                  <li key={i} className="truncate py-2 font-mono text-[11px] text-muted">
                    <Highlight text={dataset.columns.slice(0, 6).map((c) => r[c]).join(' · ')} q={q} />
                  </li>
                ))}
              </ul>
              <button onClick={() => navigate('/data')} className="border-t border-line px-[var(--pad)] py-2.5 text-left text-xs text-accent hover:underline">Open in Data Explorer →</button>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
