import { useMemo, useState } from 'react';
import { ArrowDownUp, FolderKanban, MoreHorizontal, Pencil, Plus, Search, SearchX, Trash2 } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { useRouter } from '../store/Router';
import { useConfirm } from '../store/Confirm';
import { useToast } from '../store/Toasts';
import { Badge, DemoBadge, EmptyState, PageHeader, Progress, Segmented } from '../components/ui/primitives';
import { Button } from '../components/ui/Button';
import { ProjectFormModal } from '../components/projects/ProjectFormModal';
import { PRIORITY_META, STATUS_META } from '../components/projects/meta';
import { cn, fmtDate, timeAgo } from '../lib/utils';
import type { Priority, Project, ProjectStatus } from '../types';

type SortKey = 'updated' | 'created' | 'name' | 'progress' | 'priority';
const SORTS: { value: SortKey; label: string }[] = [
  { value: 'updated', label: 'Last updated' },
  { value: 'created', label: 'Newest' },
  { value: 'name', label: 'Name (A–Z)' },
  { value: 'progress', label: 'Progress' },
  { value: 'priority', label: 'Priority' },
];

function RowMenu({ onEdit, onDelete, name }: { onEdit: () => void; onDelete: () => void; name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <button
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        className="rounded-lg p-1.5 text-faint hover:bg-white/5 hover:text-fg"
        aria-label={`Actions for ${name}`}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <MoreHorizontal className="size-4" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-30 mt-1 w-36 rounded-lg border border-line-strong bg-surface-2 p-1 shadow-xl" onClick={(e) => e.stopPropagation()}>
          <button role="menuitem" onClick={() => { setOpen(false); onEdit(); }} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted hover:bg-white/5 hover:text-fg">
            <Pencil className="size-3.5" /> Edit
          </button>
          <button role="menuitem" onClick={() => { setOpen(false); onDelete(); }} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-danger hover:bg-danger/10">
            <Trash2 className="size-3.5" /> Delete
          </button>
        </div>
      )}
    </div>
  );
}

export default function Projects() {
  const { projects, deleteProject } = useStore();
  const { query, setQuery, navigate } = useRouter();
  const confirm = useConfirm();
  const toast = useToast();
  const [editing, setEditing] = useState<Project | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const q = query.get('q') ?? '';
  const status = (query.get('status') ?? 'all') as ProjectStatus | 'all';
  const priority = (query.get('priority') ?? 'all') as Priority | 'all';
  const sort = (query.get('sort') ?? 'updated') as SortKey;

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = projects.filter(
      (p) =>
        (status === 'all' || p.status === status) &&
        (priority === 'all' || p.priority === priority) &&
        (!s || `${p.name} ${p.description} ${p.tags.join(' ')} ${p.owner}`.toLowerCase().includes(s)),
    );
    const cmp: Record<SortKey, (a: Project, b: Project) => number> = {
      updated: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
      created: (a, b) => b.createdAt.localeCompare(a.createdAt),
      name: (a, b) => a.name.localeCompare(b.name),
      progress: (a, b) => b.progress - a.progress,
      priority: (a, b) => PRIORITY_META[b.priority].rank - PRIORITY_META[a.priority].rank,
    };
    return [...list].sort(cmp[sort] ?? cmp.updated);
  }, [projects, q, status, priority, sort]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: projects.length };
    for (const p of projects) c[p.status] = (c[p.status] ?? 0) + 1;
    return c;
  }, [projects]);

  const onDelete = async (p: Project) => {
    const yes = await confirm({
      title: 'Delete project?',
      description: (
        <>
          <span className="text-fg">“{p.name}”</span> will be permanently removed. This can’t be undone.
        </>
      ),
      confirmLabel: 'Delete project',
      tone: 'danger',
    });
    if (!yes) return;
    const r = deleteProject(p.id);
    if (r.ok) toast.success(`Deleted "${p.name}"`);
    else toast.error('Could not delete project', r.error);
  };

  const openEdit = (p: Project | null) => {
    setEditing(p);
    setFormOpen(true);
  };

  const hasFilters = !!q || status !== 'all' || priority !== 'all';

  return (
    <div>
      <PageHeader
        title="Projects"
        description={`${projects.length} project${projects.length === 1 ? '' : 's'} · create by voice with “create a project called …”`}
        actions={
          <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => openEdit(null)}>
            New project
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1 lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" aria-hidden />
          <input value={q} onChange={(e) => setQuery({ q: e.target.value })} placeholder="Search name, description, tags…" className="input !pl-9" aria-label="Search projects" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="max-w-full overflow-x-auto">
            <Segmented
              label="Filter by status"
              value={status}
              onChange={(v) => setQuery({ status: v === 'all' ? null : v })}
              options={[
                { value: 'all', label: `All ${counts.all ?? 0}` },
                ...(Object.keys(STATUS_META) as ProjectStatus[]).map((s) => ({ value: s, label: `${STATUS_META[s].label} ${counts[s] ?? 0}` })),
              ]}
            />
          </div>
          <select value={priority} onChange={(e) => setQuery({ priority: e.target.value === 'all' ? null : e.target.value })} className="input !h-8 !w-auto !py-0 text-xs" aria-label="Filter by priority">
            <option value="all">Any priority</option>
            {(Object.keys(PRIORITY_META) as Priority[]).map((p) => (
              <option key={p} value={p}>
                {PRIORITY_META[p].label}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-1.5 text-xs text-faint">
            <ArrowDownUp className="size-3.5" aria-hidden />
            <span className="sr-only">Sort by</span>
            <select value={sort} onChange={(e) => setQuery({ sort: e.target.value === 'updated' ? null : e.target.value })} className="input !h-8 !w-auto !py-0 text-xs">
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="card overflow-hidden">
        {projects.length === 0 ? (
          <EmptyState
            icon={<FolderKanban className="size-5" />}
            title="No projects yet"
            description="Create your first project, or say “create a project called Nexus”."
            action={
              <Button variant="primary" onClick={() => openEdit(null)}>
                Create project
              </Button>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<SearchX className="size-5" />}
            title="No projects match these filters"
            description={q ? <>Nothing matches “{q}”.</> : 'Try a different status or priority.'}
            action={
              hasFilters && (
                <Button variant="outline" onClick={() => setQuery({ q: null, status: null, priority: null })}>
                  Clear filters
                </Button>
              )
            }
          />
        ) : (
          <>
            {/* Desktop table */}
            <table className="hidden w-full text-sm md:table">
              <caption className="sr-only">Projects ({filtered.length})</caption>
              <thead>
                <tr className="border-b border-line text-left text-xs text-faint">
                  <th scope="col" className="px-5 py-3 font-medium">Project</th>
                  <th scope="col" className="px-3 py-3 font-medium">Status</th>
                  <th scope="col" className="px-3 py-3 font-medium">Priority</th>
                  <th scope="col" className="w-48 px-3 py-3 font-medium">Progress</th>
                  <th scope="col" className="px-3 py-3 font-medium">Tasks</th>
                  <th scope="col" className="px-3 py-3 font-medium">Updated</th>
                  <th scope="col" className="w-12 px-3 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((p) => (
                  <tr key={p.id} className="group cursor-pointer transition-colors hover:bg-white/[0.02]" onClick={() => navigate(`/projects/${p.id}`)}>
                    <td className="max-w-0 px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <a href={`#/projects/${p.id}`} onClick={(e) => e.stopPropagation()} className="truncate font-medium text-fg group-hover:text-accent">
                          {p.name}
                        </a>
                        {p.isDemo && <DemoBadge />}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-faint">{p.description || 'No description'}</p>
                    </td>
                    <td className="px-3 py-3.5"><Badge tone={STATUS_META[p.status].tone} dot>{STATUS_META[p.status].label}</Badge></td>
                    <td className="px-3 py-3.5"><Badge tone={PRIORITY_META[p.priority].tone}>{PRIORITY_META[p.priority].label}</Badge></td>
                    <td className="px-3 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <Progress value={p.progress} tone={p.status === 'completed' ? 'ok' : 'accent'} label={`${p.name} progress`} />
                        <span className="w-9 text-right text-xs tabular-nums text-muted">{p.progress}%</span>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-xs tabular-nums text-muted">{p.tasksCompleted}/{p.tasksTotal}</td>
                    <td className="px-3 py-3.5 text-xs text-muted" title={fmtDate(p.updatedAt)}>{timeAgo(p.updatedAt)}</td>
                    <td className="px-3 py-3.5" onClick={(e) => e.stopPropagation()}>
                      <RowMenu name={p.name} onEdit={() => openEdit(p)} onDelete={() => void onDelete(p)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {/* Mobile cards */}
            <ul className="divide-y divide-line md:hidden">
              {filtered.map((p) => (
                <li key={p.id} className="flex items-start gap-3 p-4">
                  <button onClick={() => navigate(`/projects/${p.id}`)} className="min-w-0 flex-1 text-left">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-medium">{p.name}</span>
                      {p.isDemo && <DemoBadge />}
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <Badge tone={STATUS_META[p.status].tone} dot>{STATUS_META[p.status].label}</Badge>
                      <Badge tone={PRIORITY_META[p.priority].tone}>{PRIORITY_META[p.priority].label}</Badge>
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      <Progress value={p.progress} label={`${p.name} progress`} />
                      <span className="text-xs tabular-nums text-faint">{p.progress}%</span>
                    </div>
                  </button>
                  <RowMenu name={p.name} onEdit={() => openEdit(p)} onDelete={() => void onDelete(p)} />
                </li>
              ))}
            </ul>
            <p className={cn('border-t border-line px-5 py-2.5 text-xs text-faint')}>
              Showing {filtered.length} of {projects.length}
            </p>
          </>
        )}
      </div>

      <ProjectFormModal open={formOpen} onClose={() => setFormOpen(false)} project={editing} />
    </div>
  );
}
