import type { ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { cn, fmtPct } from '../lib/utils';

export function StatCard({ label, value, icon, sub, delta, deltaLabel, onClick }: { label: string; value: ReactNode; icon?: ReactNode; sub?: ReactNode; delta?: number | null; deltaLabel?: string; onClick?: () => void }) {
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp onClick={onClick} className={cn('card card-pad group flex flex-col text-left', onClick && 'transition-colors hover:border-line-strong')}>
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-muted">{label}</p>
        {icon && <span className="grid size-7 place-items-center rounded-lg border border-line bg-surface-2 text-faint transition-colors group-hover:text-accent">{icon}</span>}
      </div>
      <p className="mt-3 text-[26px] font-semibold leading-none tracking-tight tabular-nums text-fg">{value}</p>
      <div className="mt-2.5 flex min-h-4 flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        {delta !== undefined && (
          <span className={cn('inline-flex items-center gap-0.5 font-medium', delta === null ? 'text-faint' : delta > 0 ? 'text-ok' : delta < 0 ? 'text-danger' : 'text-faint')}>
            {delta === null ? <Minus className="size-3" /> : delta > 0 ? <ArrowUpRight className="size-3" /> : delta < 0 ? <ArrowDownRight className="size-3" /> : <Minus className="size-3" />}
            {delta === null ? 'new' : fmtPct(Math.abs(delta))}
            {deltaLabel && <span className="font-normal text-faint">{deltaLabel}</span>}
          </span>
        )}
        {sub && <span className="text-faint">{sub}</span>}
      </div>
    </Comp>
  );
}
