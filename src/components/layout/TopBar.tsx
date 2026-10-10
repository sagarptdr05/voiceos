import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, Check, ChevronRight, CircleUser, FileText, FolderKanban, Menu, PanelRightClose, PanelRightOpen, Search, Trash2, Workflow as WorkflowIcon } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { useRouter } from '../../store/Router';
import { useUI } from '../../store/UI';
import { cn, timeAgo } from '../../lib/utils';
import { PRIMARY_NAV, SECONDARY_NAV } from './nav';
import { Badge, Tooltip } from '../ui/primitives';

export interface Crumb {
  label: string;
  href?: string;
}

export function useRouteMeta(): { title: string; crumbs: Crumb[] } {
  const { segments, query } = useRouter();
  const { projects, workflows } = useStore();
  return useMemo(() => {
    const [a, b] = segments;
    const nav = [...PRIMARY_NAV, ...SECONDARY_NAV].find((n) => n.match === (a ?? ''));
    const root: Crumb = { label: 'VOICEOS', href: '/' };
    if (!a) return { title: 'Command Center', crumbs: [root, { label: 'Command Center' }] };
    if (a === 'search') return { title: 'Search', crumbs: [root, { label: `Search${query.get('q') ? `: “${query.get('q')}”` : ''}` }] };
    if (!nav) return { title: 'Not found', crumbs: [root, { label: 'Not found' }] };
    if (a === 'projects' && b) {
      const p = projects.find((x) => x.id === b);
      return { title: p?.name ?? 'Project not found', crumbs: [root, { label: 'Projects', href: '/projects' }, { label: p?.name ?? 'Not found' }] };
    }
    if (a === 'workflows' && b) {
      const w = workflows.find((x) => x.id === b);
      const label = b === 'new' ? 'New workflow' : w?.name ?? 'Not found';
      return { title: label, crumbs: [root, { label: 'Workflows', href: '/workflows' }, { label }] };
    }
    return { title: nav.label, crumbs: [root, { label: nav.label }] };
  }, [segments, query, projects, workflows]);
}

function useClickOutside(ref: React.RefObject<HTMLElement>, onOutside: () => void, active: boolean) {
  useEffect(() => {
    if (!active) return;
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onOutside();
    };
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onOutside();
    document.addEventListener('mousedown', h);
    document.addEventListener('keydown', k);
    return () => {
      document.removeEventListener('mousedown', h);
      document.removeEventListener('keydown', k);
    };
  }, [ref, onOutside, active]);
}

function GlobalSearch() {
  const { projects, workflows, reports } = useStore();
  const { navigate } = useRouter();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  useClickOutside(wrap, () => setOpen(false), open);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    const pages = [...PRIMARY_NAV, ...SECONDARY_NAV]
      .filter((n) => n.label.toLowerCase().includes(s))
      .map((n) => ({ key: `page-${n.href}`, label: n.label, kind: 'Page', href: n.href, icon: n.icon }));
    const ps = projects
      .filter((p) => `${p.name} ${p.description} ${p.tags.join(' ')}`.toLowerCase().includes(s))
      .slice(0, 5)
      .map((p) => ({ key: p.id, label: p.name, kind: 'Project', href: `/projects/${p.id}`, icon: FolderKanban }));
    const ws = workflows
      .filter((w) => `${w.name} ${w.description}`.toLowerCase().includes(s))
      .slice(0, 4)
      .map((w) => ({ key: w.id, label: w.name, kind: 'Workflow', href: `/workflows/${w.id}`, icon: WorkflowIcon }));
    const rs = reports
      .filter((r) => r.title.toLowerCase().includes(s))
      .slice(0, 3)
      .map((r) => ({ key: r.id, label: r.title, kind: 'Report', href: `/reports?id=${r.id}`, icon: FileText }));
    return [...pages, ...ps, ...ws, ...rs];
  }, [q, projects, workflows, reports]);

  const go = (href: string) => {
    navigate(href);
    setOpen(false);
    setQ('');
  };

  return (
    <div ref={wrap} className="relative hidden w-full max-w-xs md:block">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" aria-hidden />
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setIdx(0);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setIdx((i) => Math.min(results.length, i + 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setIdx((i) => Math.max(0, i - 1));
          } else if (e.key === 'Enter' && q.trim()) {
            e.preventDefault();
            const r = results[idx];
            go(r && idx < results.length ? r.href : `/search?q=${encodeURIComponent(q.trim())}`);
          }
        }}
        placeholder="Search projects, workflows…"
        className="input h-9 !rounded-[10px] !bg-surface !pl-9 text-[13px]"
        aria-label="Search workspace"
        role="combobox"
        aria-expanded={open && !!q.trim()}
        aria-controls="global-search-results"
        aria-autocomplete="list"
      />
      <AnimatePresence>
        {open && q.trim() && (
          <motion.ul
            id="global-search-results"
            role="listbox"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="absolute left-0 right-0 top-full z-50 mt-2 max-h-80 overflow-y-auto rounded-xl border border-line-strong bg-surface-2 p-1.5 shadow-2xl shadow-black/50"
          >
            {results.map((r, i) => {
              const Icon = r.icon;
              return (
                <li key={r.key} role="option" aria-selected={i === idx}>
                  <button
                    onMouseEnter={() => setIdx(i)}
                    onClick={() => go(r.href)}
                    className={cn('flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm', i === idx ? 'bg-white/[0.06] text-fg' : 'text-muted')}
                  >
                    <Icon className="size-4 text-faint" aria-hidden />
                    <span className="flex-1 truncate">{r.label}</span>
                    <span className="text-[11px] text-faint">{r.kind}</span>
                  </button>
                </li>
              );
            })}
            <li role="option" aria-selected={idx === results.length}>
              <button
                onMouseEnter={() => setIdx(results.length)}
                onClick={() => go(`/search?q=${encodeURIComponent(q.trim())}`)}
                className={cn('flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm', idx === results.length ? 'bg-white/[0.06] text-fg' : 'text-muted')}
              >
                <Search className="size-4 text-faint" aria-hidden />
                <span className="flex-1 truncate">Search everything for “{q.trim()}”</span>
                <span className="kbd">↵</span>
              </button>
            </li>
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

function Notifications() {
  const { notifications, markNotificationRead, markAllNotificationsRead, clearNotifications } = useStore();
  const { navigate } = useRouter();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  useClickOutside(wrap, () => setOpen(false), open);
  const unread = notifications.filter((n) => !n.read).length;
  const tone = { info: 'bg-info', success: 'bg-ok', warning: 'bg-warn', error: 'bg-danger' };

  return (
    <div ref={wrap} className="relative">
      <Tooltip label="Notifications" side="bottom">
        <button
          onClick={() => setOpen((o) => !o)}
          className="relative grid size-9 place-items-center rounded-[10px] text-muted transition hover:bg-white/[0.04] hover:text-fg"
          aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
          aria-expanded={open}
          aria-haspopup="dialog"
        >
          <Bell className="size-[18px]" />
          {unread > 0 && (
            <span className="absolute right-1.5 top-1.5 grid min-w-4 place-items-center rounded-full bg-accent px-1 text-[9.5px] font-bold leading-4 text-accent-ink">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </button>
      </Tooltip>
      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Notifications"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="absolute right-0 top-full z-50 mt-2 w-[min(360px,calc(100vw-2rem))] rounded-xl border border-line-strong bg-surface-2 shadow-2xl shadow-black/50"
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <p className="text-sm font-medium">Notifications</p>
              <div className="flex gap-1">
                <button onClick={markAllNotificationsRead} disabled={!unread} className="rounded-md px-2 py-1 text-xs text-muted hover:bg-white/5 hover:text-fg disabled:opacity-40">
                  <Check className="mr-1 inline size-3" />
                  Mark all read
                </button>
                <button onClick={clearNotifications} disabled={!notifications.length} className="rounded-md px-2 py-1 text-xs text-muted hover:bg-white/5 hover:text-fg disabled:opacity-40" aria-label="Clear all notifications">
                  <Trash2 className="inline size-3" />
                </button>
              </div>
            </div>
            <ul className="max-h-96 overflow-y-auto p-1.5">
              {notifications.length === 0 && <li className="px-3 py-8 text-center text-sm text-faint">You're all caught up.</li>}
              {notifications.map((n) => (
                <li key={n.id}>
                  <button
                    onClick={() => {
                      markNotificationRead(n.id);
                      if (n.href) {
                        navigate(n.href.replace(/^#/, ''));
                        setOpen(false);
                      }
                    }}
                    className="flex w-full gap-3 rounded-lg px-2.5 py-2.5 text-left hover:bg-white/[0.04]"
                  >
                    <span className={cn('mt-1.5 size-1.5 shrink-0 rounded-full', n.read ? 'bg-transparent' : tone[n.level])} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className={cn('block text-sm', n.read ? 'text-muted' : 'text-fg')}>{n.title}</span>
                      {n.body && <span className="mt-0.5 block text-xs text-faint">{n.body}</span>}
                      <span className="mt-1 block text-[11px] text-faint">{timeAgo(n.timestamp)}</span>
                    </span>
                    {!n.read && <span className="sr-only">Unread</span>}
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ProfileMenu() {
  const { settings, storageOk } = useStore();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  useClickOutside(wrap, () => setOpen(false), open);
  const initials = settings.userName
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return (
    <div ref={wrap} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-[10px] p-1 pr-1 transition hover:bg-white/[0.04] sm:pr-2"
        aria-label="Profile menu"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <span className="grid size-7 place-items-center rounded-full bg-gradient-to-br from-accent/80 to-accent/30 text-[11px] font-semibold text-accent-ink">{initials || <CircleUser className="size-4" />}</span>
        <span className="hidden text-[13px] text-muted sm:block">{settings.userName}</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="absolute right-0 top-full z-50 mt-2 w-60 rounded-xl border border-line-strong bg-surface-2 p-1.5 shadow-2xl shadow-black/50"
          >
            <div className="px-2.5 py-2">
              <p className="text-sm font-medium">{settings.userName}</p>
              <p className="text-xs text-faint">Local workspace · {storageOk ? 'saved in this browser' : 'storage unavailable'}</p>
            </div>
            <div className="my-1 h-px bg-line" />
            {[
              { label: 'Settings', href: '#/settings' },
              { label: 'Help & commands', href: '#/help' },
              { label: 'Reports', href: '#/reports' },
            ].map((i) => (
              <a key={i.href} role="menuitem" href={i.href} onClick={() => setOpen(false)} className="block rounded-lg px-2.5 py-2 text-sm text-muted hover:bg-white/[0.05] hover:text-fg">
                {i.label}
              </a>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function TopBar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { title, crumbs } = useRouteMeta();
  const { storageOk } = useStore();
  const { aiOpen, toggleAI } = useUI();
  const { navigate } = useRouter();
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-bg/80 px-4 backdrop-blur sm:px-6">
      <button onClick={onOpenMenu} className="-ml-1 rounded-lg p-1.5 text-muted hover:bg-white/5 hover:text-fg lg:hidden" aria-label="Open navigation">
        <Menu className="size-5" />
      </button>
      <div className="min-w-0 flex-1">
        <nav aria-label="Breadcrumb" className="hidden sm:block">
          <ol className="flex items-center gap-1 text-[11px] text-faint">
            {crumbs.map((c, i) => (
              <li key={i} className="flex min-w-0 items-center gap-1">
                {i > 0 && <ChevronRight className="size-3 shrink-0" aria-hidden />}
                {c.href && i < crumbs.length - 1 ? (
                  <button onClick={() => navigate(c.href!)} className="truncate hover:text-muted">
                    {c.label}
                  </button>
                ) : (
                  <span aria-current={i === crumbs.length - 1 ? 'page' : undefined} className="truncate">
                    {c.label}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>
        <p className="truncate text-[15px] font-semibold leading-tight text-fg">{title}</p>
      </div>
      {!storageOk && (
        <Badge tone="warn" className="hidden sm:inline-flex">
          Not saved — storage blocked
        </Badge>
      )}
      <GlobalSearch />
      <Notifications />
      <Tooltip label={aiOpen ? 'Hide AI Core' : 'Show AI Core'} side="bottom">
        <button
          onClick={toggleAI}
          className="grid size-9 place-items-center rounded-[10px] text-muted transition hover:bg-white/[0.04] hover:text-fg"
          aria-label={aiOpen ? 'Hide AI Core panel' : 'Show AI Core panel'}
          aria-pressed={aiOpen}
        >
          {aiOpen ? <PanelRightClose className="size-[18px]" /> : <PanelRightOpen className="size-[18px]" />}
        </button>
      </Tooltip>
      <ProfileMenu />
    </header>
  );
}
