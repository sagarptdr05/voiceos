import { Suspense, useEffect, useRef, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../../store/AppStore';
import { useRouter } from '../../store/Router';
import { useCommandCenter } from '../../store/CommandCenter';
import { useUI } from '../../store/UI';
import { useToast } from '../../store/Toasts';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { AIPanel } from './AIPanel';
import { CommandBar } from './CommandBar';
import { PageSkeleton } from './PageSkeleton';

function isTypingTarget(el: EventTarget | null) {
  const t = el as HTMLElement | null;
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
}

export function AppShell({ children }: { children: ReactNode }) {
  const { settings, updateSettings, recoveredKeys } = useStore();
  const { path } = useRouter();
  const { focusInput, voice } = useCommandCenter();
  const { navOpen, setNavOpen, toggleAI } = useUI();
  const toast = useToast();

  // Apply appearance settings to the document root.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.accent = settings.accent;
    root.dataset.density = settings.density;
    root.dataset.motion = settings.motion;
    root.dataset.contrast = settings.highContrast ? 'high' : 'normal';
  }, [settings.accent, settings.density, settings.motion, settings.highContrast]);

  const recoveryShown = useRef(false);
  useEffect(() => {
    if (recoveryShown.current || !recoveredKeys.length) return;
    recoveryShown.current = true; // guard against StrictMode's double effect run in development
    toast.warning('Some saved data was invalid and has been reset', `Recovered: ${recoveredKeys.join(', ')}. Valid records were kept.`);
  }, [recoveredKeys, toast]);

  // Close the mobile nav on route change.
  useEffect(() => setNavOpen(false), [path, setNavOpen]);

  // Global keyboard shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        focusInput();
      } else if (mod && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        voice.toggle();
      } else if (mod && e.key === '.') {
        e.preventDefault();
        toggleAI();
      } else if (mod && e.key.toLowerCase() === 'b' && !isTypingTarget(e.target)) {
        e.preventDefault();
        updateSettings({ sidebarCollapsed: !settings.sidebarCollapsed });
      } else if (e.key === '/' && !mod && !isTypingTarget(e.target)) {
        e.preventDefault();
        focusInput();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focusInput, voice, toggleAI, updateSettings, settings.sidebarCollapsed]);

  return (
    <div className="flex h-dvh overflow-hidden bg-bg text-fg">
      <a href="#main-content" onClick={(e) => { e.preventDefault(); document.getElementById('main-content')?.focus(); }} className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[200] focus:rounded-lg focus:bg-accent focus:px-3 focus:py-2 focus:text-accent-ink">
        Skip to content
      </a>
      <Sidebar mobileOpen={navOpen} onMobileClose={() => setNavOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onOpenMenu={() => setNavOpen(true)} />
        <div className="flex min-h-0 flex-1">
          <div className="flex min-w-0 flex-1 flex-col">
            <main id="main-content" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto outline-none">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={path}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, transition: { duration: 0.08 } }}
                  transition={{ duration: 0.18, ease: 'easeOut' }}
                  className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:py-8"
                >
                  <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
                </motion.div>
              </AnimatePresence>
            </main>
            <CommandBar />
          </div>
          <AIPanel />
        </div>
      </div>
    </div>
  );
}
