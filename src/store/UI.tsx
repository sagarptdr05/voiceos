// Transient UI state (not persisted): drawers on smaller screens.
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useStore } from './AppStore';

interface UIValue {
  isWide: boolean; // ≥1280px: AI panel docks beside content
  aiOpen: boolean;
  toggleAI: () => void;
  closeAI: () => void;
  navOpen: boolean;
  setNavOpen: (v: boolean) => void;
}

const Ctx = createContext<UIValue | null>(null);

export function UIProvider({ children }: { children: ReactNode }) {
  const { settings, updateSettings } = useStore();
  const isWide = useMediaQuery('(min-width: 1280px)');
  const [drawer, setDrawer] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const aiOpen = isWide ? settings.aiPanelOpen : drawer;
  const toggleAI = useCallback(() => {
    if (isWide) updateSettings({ aiPanelOpen: !settings.aiPanelOpen });
    else setDrawer((d) => !d);
  }, [isWide, settings.aiPanelOpen, updateSettings]);
  const closeAI = useCallback(() => {
    if (isWide) updateSettings({ aiPanelOpen: false });
    else setDrawer(false);
  }, [isWide, updateSettings]);
  const value = useMemo(() => ({ isWide, aiOpen, toggleAI, closeAI, navOpen, setNavOpen }), [isWide, aiOpen, toggleAI, closeAI, navOpen]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useUI(): UIValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useUI must be used inside <UIProvider>');
  return v;
}
