import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from '../components/ui/Modal';
import { Button } from '../components/ui/Button';

interface ConfirmOptions {
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'default';
  /** When set, the user must type this text to enable confirmation. */
  requireText?: string;
}

type ConfirmFn = (o: ConfirmOptions) => Promise<boolean>;
const Ctx = createContext<ConfirmFn | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const [typed, setTyped] = useState('');
  const resolver = useRef<((v: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((o) => {
    setOpts(o);
    setTyped('');
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const close = (v: boolean) => {
    resolver.current?.(v);
    resolver.current = null;
    setOpts(null);
  };

  const blocked = !!opts?.requireText && typed.trim() !== opts.requireText;

  return (
    <Ctx.Provider value={confirm}>
      {children}
      <Modal open={!!opts} onClose={() => close(false)} title={opts?.title ?? ''} size="sm" role="alertdialog">
        {opts && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!blocked) close(true);
            }}
          >
            <div className="flex gap-3">
              {opts.tone === 'danger' && (
                <div className="grid size-9 shrink-0 place-items-center rounded-full bg-danger/10 text-danger">
                  <AlertTriangle className="size-4" aria-hidden />
                </div>
              )}
              <div className="text-sm leading-relaxed text-muted">{opts.description}</div>
            </div>
            {opts.requireText && (
              <label className="mt-4 block text-xs text-muted">
                Type <span className="font-mono text-fg">{opts.requireText}</span> to confirm
                <input
                  autoFocus
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  className="input mt-1.5"
                  aria-label={`Type ${opts.requireText} to confirm`}
                />
              </label>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => close(false)} autoFocus={!opts.requireText}>
                {opts.cancelLabel ?? 'Cancel'}
              </Button>
              <Button type="submit" variant={opts.tone === 'danger' ? 'danger' : 'primary'} disabled={blocked}>
                {opts.confirmLabel ?? 'Confirm'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </Ctx.Provider>
  );
}

export function useConfirm(): ConfirmFn {
  const v = useContext(Ctx);
  if (!v) throw new Error('useConfirm must be used inside <ConfirmProvider>');
  return v;
}
