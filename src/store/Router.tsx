// Tiny hash router: #/path/segments?query=string. Keeps deep links working on any static host.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export interface Route {
  path: string;
  segments: string[];
  query: URLSearchParams;
}

interface RouterValue extends Route {
  navigate: (to: string, opts?: { replace?: boolean }) => void;
  setQuery: (patch: Record<string, string | null>) => void;
}

function parseHash(): Route {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const [pathPart, queryPart = ''] = raw.split('?');
  const path = '/' + pathPart.split('/').filter(Boolean).map(decodeURIComponent).join('/');
  return { path, segments: path.split('/').filter(Boolean), query: new URLSearchParams(queryPart) };
}

const Ctx = createContext<RouterValue | null>(null);

export function RouterProvider({ children }: { children: ReactNode }) {
  const [route, setRoute] = useState<Route>(parseHash);

  useEffect(() => {
    const onChange = () => setRoute(parseHash());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const navigate = useCallback((to: string, opts?: { replace?: boolean }) => {
    const target = to.startsWith('#') ? to : `#${to.startsWith('/') ? to : `/${to}`}`;
    if (window.location.hash === target) return;
    if (opts?.replace) {
      window.history.replaceState(null, '', target);
      setRoute(parseHash());
    } else {
      window.location.hash = target;
    }
  }, []);

  const setQuery = useCallback(
    (patch: Record<string, string | null>) => {
      const cur = parseHash();
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === '') cur.query.delete(k);
        else cur.query.set(k, v);
      }
      const qs = cur.query.toString();
      navigate(`${cur.path}${qs ? `?${qs}` : ''}`, { replace: true });
    },
    [navigate],
  );

  const value = useMemo(() => ({ ...route, navigate, setQuery }), [route, navigate, setQuery]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useRouter(): RouterValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useRouter must be used inside <RouterProvider>');
  return v;
}
