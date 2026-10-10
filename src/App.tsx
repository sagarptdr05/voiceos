import { lazy, type ReactNode } from 'react';
import { MotionConfig } from 'framer-motion';
import { AppStoreProvider, useStore } from './store/AppStore';
import { RouterProvider, useRouter } from './store/Router';
import { ToastProvider } from './store/Toasts';
import { ConfirmProvider } from './store/Confirm';
import { UIProvider } from './store/UI';
import { CommandCenterProvider } from './store/CommandCenter';
import { AppShell } from './components/layout/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import NotFound from './pages/NotFound';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Projects = lazy(() => import('./pages/Projects'));
const ProjectDetail = lazy(() => import('./pages/ProjectDetail'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Workflows = lazy(() => import('./pages/Workflows'));
const WorkflowEditor = lazy(() => import('./pages/WorkflowEditor'));
const DataExplorer = lazy(() => import('./pages/DataExplorer'));
const Reports = lazy(() => import('./pages/Reports'));
const Settings = lazy(() => import('./pages/Settings'));
const Help = lazy(() => import('./pages/Help'));
const Search = lazy(() => import('./pages/Search'));

function Routes(): ReactNode {
  const { segments } = useRouter();
  const [a, b, c] = segments;
  if (c) return <NotFound />;
  switch (a) {
    case undefined:
      return <Dashboard />;
    case 'projects':
      return b ? <ProjectDetail id={b} /> : <Projects />;
    case 'analytics':
      return b ? <NotFound /> : <Analytics />;
    case 'workflows':
      return b ? <WorkflowEditor key={b} id={b} /> : <Workflows />;
    case 'data':
      return b ? <NotFound /> : <DataExplorer />;
    case 'reports':
      return b ? <NotFound /> : <Reports />;
    case 'settings':
      return b ? <NotFound /> : <Settings />;
    case 'help':
      return b ? <NotFound /> : <Help />;
    case 'search':
      return b ? <NotFound /> : <Search />;
    default:
      return <NotFound />;
  }
}

function RoutedContent() {
  const { path } = useRouter();
  return (
    <ErrorBoundary inline key={path}>
      <Routes />
    </ErrorBoundary>
  );
}

function MotionRoot({ children }: { children: ReactNode }) {
  const { settings } = useStore();
  const reduced = settings.motion === 'reduced' ? 'always' : settings.motion === 'full' ? 'never' : 'user';
  return <MotionConfig reducedMotion={reduced}>{children}</MotionConfig>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppStoreProvider>
        <MotionRoot>
          <RouterProvider>
            <ToastProvider>
              <ConfirmProvider>
                <UIProvider>
                  <CommandCenterProvider>
                    <AppShell>
                      <RoutedContent />
                    </AppShell>
                  </CommandCenterProvider>
                </UIProvider>
              </ConfirmProvider>
            </ToastProvider>
          </RouterProvider>
        </MotionRoot>
      </AppStoreProvider>
    </ErrorBoundary>
  );
}
