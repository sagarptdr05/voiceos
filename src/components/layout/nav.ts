import { BarChart3, Database, FileText, FolderKanban, HelpCircle, LayoutDashboard, Settings, Workflow, type LucideIcon } from 'lucide-react';

export interface NavItem {
  label: string;
  href: string;
  match: string; // first path segment ('' for dashboard)
  icon: LucideIcon;
  shortcut?: string;
}

export const PRIMARY_NAV: NavItem[] = [
  { label: 'Command Center', href: '/', match: '', icon: LayoutDashboard },
  { label: 'Projects', href: '/projects', match: 'projects', icon: FolderKanban },
  { label: 'Analytics', href: '/analytics', match: 'analytics', icon: BarChart3 },
  { label: 'Workflows', href: '/workflows', match: 'workflows', icon: Workflow },
  { label: 'Data Explorer', href: '/data', match: 'data', icon: Database },
  { label: 'Reports', href: '/reports', match: 'reports', icon: FileText },
];

export const SECONDARY_NAV: NavItem[] = [
  { label: 'Settings', href: '/settings', match: 'settings', icon: Settings },
  { label: 'Help', href: '/help', match: 'help', icon: HelpCircle },
];
