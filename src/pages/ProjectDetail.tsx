import { useMemo, useState } from 'react';
import { ArrowLeft, Calendar, CheckSquare, Clock, FolderX, Pencil, Tag, Trash2, User } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { useRouter } from '../store/Router';
import { useConfirm } from '../store/Confirm';
import { useToast } from '../store/Toasts';
import { Badge, Card, CardHeader, DemoBadge, EmptyState, Progress } from '../components/ui/primitives';
import { Button } from '../components/ui/Button';
import { ProjectFormModal } from '../components/projects/ProjectFormModal';
import { PRIORITY_META, STATUS_META } from '../components/projects/meta';
import { fmtDate, fmtDateTime, timeAgo } from '../lib/utils';
import type { ProjectStatus } from '../types';

export default function ProjectDetail({ id }: { id: string }) {
  const { projects, activity, updateProject, deleteProject } = useStore();
  const { navigate } = useRouter();
  const confirm = useConfirm();
  const toast = useToast();
  const [editOpen, setEditOpen] = useState(false);
  const project = projects.find((p) => p.id === id);

  const history = useMemo(
    () => (project ? activity.filter((e) => e.type === 'project' && e.message.includes(`"${project.name}"`)).slice(0, 12) : []),
    [activity, project],
  );

  if (!project)
    return (
      <EmptyState
        icon={<FolderX className="size-5" />}
        title="Project not found"
        description="It may have been deleted, or the link is out of date."
        action={<Button variant="primary" onClick={() => navigate('/projects')}>Back to projects</Button>}
        className="py-24"
      />
    );

  const remove = async () => {
    const yes = await confirm({
      title: 'Delete project?',
      description: <><span className="text-fg">“{project.name}”</span> will be permanently removed. This can’t be undone.</>,
      confirmLabel: 'Delete project',
      tone: 'danger',
    });
    if (!yes) return;
    const r = deleteProject(project.id);
    if (r.ok) {
      toast.success(`Deleted "${project.name}"`);
      navigate('/projects');
    } else toast.error('Could not delete', r.error);
  };

  const setStatus = (s: ProjectStatus) => {
    const r = updateProject(project.id, { status: s });
    if (r.ok) toast.success(`Status set to ${STATUS_META[s].label}`);
    else toast.error('Update failed', r.error);
  };

  const remaining = project.tasksTotal - project.tasksCompleted;

  return (
    <div className="space-y-6">
      <div>
        <button onClick={() => navigate('/projects')} className="mb-4 inline-flex items-center gap-1.5 text-xs text-muted hover:text-fg">
          <ArrowLeft className="size-3.5" /> All projects
        </button>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight">{project.name}</h1>
              {project.isDemo && <DemoBadge />}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge tone={STATUS_META[project.status].tone} dot>{STATUS_META[project.status].label}</Badge>
              <Badge tone={PRIORITY_META[project.priority].tone}>{PRIORITY_META[project.priority].label} priority</Badge>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" icon={<Pencil className="size-4" />} onClick={() => setEditOpen(true)}>Edit</Button>
            <Button variant="ghost" className="text-danger hover:!text-danger hover:!bg-danger/10" icon={<Trash2 className="size-4" />} onClick={() => void remove()}>Delete</Button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Overview" />
          <div className="px-[var(--pad)] pb-[var(--pad)]">
            <p className="text-sm leading-relaxed text-muted">{project.description || 'No description yet. Use Edit to add one.'}</p>
            <div className="mt-6">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="text-muted">Progress</span>
                <span className="font-medium tabular-nums">{project.progress}%</span>
              </div>
              <Progress value={project.progress} tone={project.status === 'completed' ? 'ok' : 'accent'} className="h-2" label="Project progress" />
            </div>
            <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                { icon: CheckSquare, label: 'Tasks done', value: `${project.tasksCompleted} / ${project.tasksTotal}` },
                { icon: Clock, label: 'Remaining', value: String(remaining) },
                { icon: Calendar, label: 'Created', value: fmtDate(project.createdAt) },
                { icon: User, label: 'Owner', value: project.owner },
              ].map((m) => (
                <div key={m.label} className="rounded-xl border border-line bg-surface-2/60 p-3">
                  <dt className="flex items-center gap-1.5 text-[11px] text-faint"><m.icon className="size-3" aria-hidden />{m.label}</dt>
                  <dd className="mt-1 truncate text-sm font-medium tabular-nums">{m.value}</dd>
                </div>
              ))}
            </dl>
            {project.tags.length > 0 && (
              <div className="mt-5 flex flex-wrap items-center gap-1.5">
                <Tag className="size-3.5 text-faint" aria-hidden />
                {project.tags.map((t) => <Badge key={t}>{t}</Badge>)}
              </div>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Quick status" subtitle="Updates instantly everywhere" />
          <div className="grid grid-cols-2 gap-2 px-[var(--pad)] pb-[var(--pad)]">
            {(Object.keys(STATUS_META) as ProjectStatus[]).map((s) => (
              <button
                key={s}
                onClick={() => setStatus(s)}
                disabled={project.status === s}
                aria-pressed={project.status === s}
                className="rounded-xl border border-line bg-surface-2/60 px-3 py-2.5 text-left text-sm transition enabled:hover:border-line-strong disabled:border-accent/40 disabled:bg-accent/[0.06]"
              >
                <span className="mb-1 block size-1.5 rounded-full" style={{ background: STATUS_META[s].color }} aria-hidden />
                {STATUS_META[s].label}
              </button>
            ))}
          </div>
          <div className="border-t border-line px-[var(--pad)] py-3 text-xs text-faint">
            Last updated {timeAgo(project.updatedAt)} · try “mark {project.name} as completed”
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader title="Project history" subtitle="Changes recorded in the activity log" />
        {history.length === 0 ? (
          <p className="px-[var(--pad)] pb-[var(--pad)] text-sm text-faint">No recorded changes yet{project.isDemo ? ' (demo projects start without history)' : ''}.</p>
        ) : (
          <ol className="px-[var(--pad)] pb-[var(--pad)]">
            {history.map((e) => (
              <li key={e.id} className="flex gap-3 border-l border-line py-2 pl-4">
                <div className="min-w-0">
                  <p className="text-sm">{e.message}</p>
                  <p className="text-[11px] text-faint">{fmtDateTime(e.timestamp)}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <ProjectFormModal open={editOpen} onClose={() => setEditOpen(false)} project={project} />
    </div>
  );
}
