import type { TooltipProps } from 'recharts';

type Payload = { name?: string | number; value?: number | string; color?: string; dataKey?: string | number; payload?: Record<string, unknown> };

export function ChartTooltip({ active, payload, label, formatter }: TooltipProps<number, string> & { formatter?: (v: number | string) => string }) {
  if (!active || !payload?.length) return null;
  const items = payload as Payload[];
  return (
    <div className="rounded-lg border border-line-strong bg-surface-2/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
      {label !== undefined && label !== '' && <p className="mb-1.5 font-medium text-fg">{label}</p>}
      <ul className="space-y-1">
        {items.map((p, i) => (
          <li key={i} className="flex items-center gap-2 text-muted">
            <span className="size-2 rounded-sm" style={{ background: p.color ?? (p.payload?.fill as string) }} aria-hidden />
            <span className="flex-1">{p.name}</span>
            <span className="font-medium tabular-nums text-fg">{formatter && p.value !== undefined ? formatter(p.value) : p.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export const AXIS = { stroke: 'transparent', tickLine: false, axisLine: false, tick: { fill: 'var(--faint)', fontSize: 11 } } as const;
export const GRID = { stroke: 'var(--line)', strokeDasharray: '3 3', vertical: false } as const;
