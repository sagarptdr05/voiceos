import { cn } from '../../lib/utils';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-8', className)} aria-hidden>
      <rect width="32" height="32" rx="9" fill="var(--surface-3)" />
      <rect x="0.5" y="0.5" width="31" height="31" rx="8.5" fill="none" stroke="var(--line-strong)" />
      <g stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round">
        <path d="M8 14v4" />
        <path d="M12 11v10" />
        <path d="M16 8v16" />
        <path d="M20 11v10" />
        <path d="M24 14v4" />
      </g>
    </svg>
  );
}
