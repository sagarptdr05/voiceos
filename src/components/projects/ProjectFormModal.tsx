import { useEffect, useState } from 'react';
import type { Priority, Project, ProjectStatus } from '../../types';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Field } from '../ui/primitives';
import { useStore } from '../../store/AppStore';
import { useToast } from '../../store/Toasts';
import { PRIORITY_META, STATUS_META } from './meta';

interface Props {
  open: boolean;
  onClose: () => void;
  project?: Project | null;
  onSaved?: (p: Project) => void;
}

interface FormState {
  name: string;
  description: string;
  status: ProjectStatus;
  priority: Priority;
  progress: string;
  tasksTotal: string;
  tasksCompleted: string;
  tags: string;
}

const empty: FormState = { name: '', description: '', status: 'planning', priority: 'medium', progress: '0', tasksTotal: '0', tasksCompleted: '0', tags: '' };

export function ProjectFormModal({ open, onClose, project, onSaved }: Props) {
  const { addProject, updateProject } = useStore();
  const toast = useToast();
  const [f, setF] = useState<FormState>(empty);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setF(
      project
        ? {
            name: project.name,
            description: project.description,
            status: project.status,
            priority: project.priority,
            progress: String(project.progress),
            tasksTotal: String(project.tasksTotal),
            tasksCompleted: String(project.tasksCompleted),
            tags: project.tags.join(', '),
          }
        : empty,
    );
  }, [open, project]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setF((s) => ({ ...s, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const validate = () => {
    const e: typeof errors = {};
    if (!f.name.trim()) e.name = 'Name is required.';
    else if (f.name.trim().length > 80) e.name = 'Keep the name under 80 characters.';
    if (f.description.length > 1000) e.description = 'Description must be 1000 characters or fewer.';
    const prog = Number(f.progress);
    if (!/^\d+$/.test(f.progress.trim()) || prog < 0 || prog > 100) e.progress = 'Enter a whole number from 0 to 100.';
    const tt = Number(f.tasksTotal);
    const tc = Number(f.tasksCompleted);
    if (!/^\d+$/.test(f.tasksTotal.trim()) || tt > 10000) e.tasksTotal = 'Enter a whole number (0–10,000).';
    if (!/^\d+$/.test(f.tasksCompleted.trim())) e.tasksCompleted = 'Enter a whole number.';
    else if (tc > tt) e.tasksCompleted = 'Completed tasks cannot exceed total tasks.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!validate()) return;
    const input = {
      name: f.name,
      description: f.description,
      status: f.status,
      priority: f.priority,
      progress: Number(f.progress),
      tasksTotal: Number(f.tasksTotal),
      tasksCompleted: Number(f.tasksCompleted),
      tags: f.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 10),
    };
    const r = project ? updateProject(project.id, input) : addProject(input);
    if (!r.ok) {
      setErrors({ name: r.error });
      return;
    }
    toast.success(project ? `Saved "${r.value.name}"` : `Project "${r.value.name}" created`);
    onSaved?.(r.value);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={project ? 'Edit project' : 'New project'} description={project ? undefined : 'Projects appear on the dashboard and in reports immediately.'} size="lg">
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field label="Name" htmlFor="pf-name" error={errors.name}>
          <input id="pf-name" className="input" value={f.name} onChange={(e) => set('name', e.target.value)} aria-invalid={!!errors.name} maxLength={100} autoFocus placeholder="e.g. Nexus" />
        </Field>
        <Field label="Description" htmlFor="pf-desc" error={errors.description} hint={`${f.description.length}/1000`}>
          <textarea id="pf-desc" className="input min-h-20 resize-y" value={f.description} onChange={(e) => set('description', e.target.value)} aria-invalid={!!errors.description} placeholder="What is this project about?" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Status" htmlFor="pf-status">
            <select id="pf-status" className="input" value={f.status} onChange={(e) => set('status', e.target.value as ProjectStatus)}>
              {(Object.keys(STATUS_META) as ProjectStatus[]).map((s) => (
                <option key={s} value={s}>
                  {STATUS_META[s].label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Priority" htmlFor="pf-priority">
            <select id="pf-priority" className="input" value={f.priority} onChange={(e) => set('priority', e.target.value as Priority)}>
              {(Object.keys(PRIORITY_META) as Priority[]).map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_META[p].label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Progress (%)" htmlFor="pf-progress" error={errors.progress}>
            <input id="pf-progress" inputMode="numeric" className="input" value={f.status === 'completed' ? '100' : f.progress} disabled={f.status === 'completed'} onChange={(e) => set('progress', e.target.value)} aria-invalid={!!errors.progress} />
          </Field>
          <Field label="Total tasks" htmlFor="pf-tt" error={errors.tasksTotal}>
            <input id="pf-tt" inputMode="numeric" className="input" value={f.tasksTotal} onChange={(e) => set('tasksTotal', e.target.value)} aria-invalid={!!errors.tasksTotal} />
          </Field>
          <Field label="Completed tasks" htmlFor="pf-tc" error={errors.tasksCompleted}>
            <input id="pf-tc" inputMode="numeric" className="input" value={f.tasksCompleted} onChange={(e) => set('tasksCompleted', e.target.value)} aria-invalid={!!errors.tasksCompleted} />
          </Field>
        </div>
        <Field label="Tags" htmlFor="pf-tags" hint="Comma-separated, up to 10.">
          <input id="pf-tags" className="input" value={f.tags} onChange={(e) => set('tags', e.target.value)} placeholder="data, platform" />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            {project ? 'Save changes' : 'Create project'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
