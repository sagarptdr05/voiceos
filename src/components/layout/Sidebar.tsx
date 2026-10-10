import { AnimatePresence, motion } from 'framer-motion';
import { ChevronsLeft, ChevronsRight, X } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { useRouter } from '../../store/Router';
import { cn } from '../../lib/utils';
import { Tooltip } from '../ui/primitives';
import { LogoMark } from './Logo';
import { PRIMARY_NAV, SECONDARY_NAV, type NavItem } from './nav';

function NavLink({ item, collapsed, onNavigate }: { item: NavItem; collapsed: boolean; onNavigate?: () => void }) {
  const { segments } = useRouter();
  const active = (segments[0] ?? '') === item.match;
  const Icon = item.icon;
  return (
    <Tooltip label={item.label} disabled={!collapsed}>
      <a
        href={`#${item.href}`}
        onClick={onNavigate}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'group relative flex h-9 items-center gap-3 rounded-[10px] text-sm transition-colors',
          collapsed ? 'w-10 justify-center' : 'w-full px-3',
          active ? 'bg-white/[0.06] text-fg' : 'text-muted hover:bg-white/[0.03] hover:text-fg',
        )}
      >
        {active && <motion.span layoutId="nav-active" className="absolute -left-3 h-5 w-[3px] rounded-r-full bg-accent" />}
        <Icon className={cn('size-[18px] shrink-0', active ? 'text-accent' : 'text-faint group-hover:text-muted')} aria-hidden />
        {!collapsed && <span className="truncate">{item.label}</span>}
        {collapsed && <span className="sr-only">{item.label}</span>}
      </a>
    </Tooltip>
  );
}

function SidebarBody({ collapsed, onNavigate, onClose }: { collapsed: boolean; onNavigate?: () => void; onClose?: () => void }) {
  const { settings, updateSettings, projects, workflows } = useStore();
  return (
    <div className="flex h-full flex-col">
      <div className={cn('flex h-14 items-center gap-2.5 border-b border-line', collapsed ? 'justify-center px-2' : 'px-4')}>
        <LogoMark className="size-7" />
        {!collapsed && (
          <div className="min-w-0 flex-1 leading-tight">
            <p className="text-[13px] font-semibold tracking-[0.14em] text-fg">VOICEOS</p>
            <p className="truncate text-[10.5px] text-faint">AI Command Center</p>
          </div>
        )}
        {onClose && (
          <button onClick={onClose} className="rounded-lg p-1.5 text-faint hover:bg-white/5 hover:text-fg" aria-label="Close navigation">
            <X className="size-4" />
          </button>
        )}
      </div>
      <nav aria-label="Primary" className={cn('flex-1 space-y-1 overflow-y-auto py-4', collapsed ? 'px-3.5' : 'px-3')}>
        {!collapsed && <p className="eyebrow mb-2 px-3">Workspace</p>}
        {PRIMARY_NAV.map((item) => (
          <NavLink key={item.href} item={item} collapsed={collapsed} onNavigate={onNavigate} />
        ))}
        {!collapsed && (
          <div className="mt-6 rounded-xl border border-line bg-surface-2/60 p-3">
            <p className="eyebrow">At a glance</p>
            <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
              <div>
                <dt className="text-faint">Projects</dt>
                <dd className="font-medium text-fg tabular-nums">{projects.length}</dd>
              </div>
              <div>
                <dt className="text-faint">Workflows</dt>
                <dd className="font-medium text-fg tabular-nums">{workflows.length}</dd>
              </div>
            </dl>
          </div>
        )}
      </nav>
      <div className={cn('space-y-1 border-t border-line py-3', collapsed ? 'px-3.5' : 'px-3')}>
        {SECONDARY_NAV.map((item) => (
          <NavLink key={item.href} item={item} collapsed={collapsed} onNavigate={onNavigate} />
        ))}
        {!onClose && (
          <Tooltip label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} disabled={!collapsed}>
            <button
              onClick={() => updateSettings({ sidebarCollapsed: !settings.sidebarCollapsed })}
              className={cn(
                'flex h-9 items-center gap-3 rounded-[10px] text-sm text-faint transition-colors hover:bg-white/[0.03] hover:text-fg',
                collapsed ? 'w-10 justify-center' : 'w-full px-3',
              )}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!collapsed}
            >
              {collapsed ? <ChevronsRight className="size-[18px]" /> : <ChevronsLeft className="size-[18px]" />}
              {!collapsed && <span>Collapse</span>}
            </button>
          </Tooltip>
        )}
      </div>
    </div>
  );
}

export function Sidebar({ mobileOpen, onMobileClose }: { mobileOpen: boolean; onMobileClose: () => void }) {
  const { settings } = useStore();
  const collapsed = settings.sidebarCollapsed;
  return (
    <>
      <aside
        className={cn(
          'hidden shrink-0 border-r border-line bg-surface/60 transition-[width] duration-200 lg:block',
          collapsed ? 'w-[68px]' : 'w-60',
        )}
      >
        <SidebarBody collapsed={collapsed} />
      </aside>
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-[70] lg:hidden">
            <motion.div className="absolute inset-0 bg-black/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onMobileClose} />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Navigation"
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              className="absolute inset-y-0 left-0 w-64 border-r border-line bg-surface"
            >
              <SidebarBody collapsed={false} onNavigate={onMobileClose} onClose={onMobileClose} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
