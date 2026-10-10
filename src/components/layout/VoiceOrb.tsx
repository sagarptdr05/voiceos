import { Loader2, Mic, MicOff, Square } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { VoiceState } from '../../hooks/useSpeechRecognition';

export function Waveform({ active, bars = 5, className }: { active: boolean; bars?: number; className?: string }) {
  return (
    <span className={cn('flex h-4 items-center gap-[3px]', className)} aria-hidden>
      {Array.from({ length: bars }, (_, i) => (
        <span
          key={i}
          className={cn('w-[3px] rounded-full bg-accent', active ? 'wave-bar h-full' : 'h-1.5 opacity-50')}
          style={active ? { animationDelay: `${i * 0.12}s` } : undefined}
        />
      ))}
    </span>
  );
}

/** Large microphone control, used on the dashboard hero. */
export function MicButton({
  state,
  supported,
  enabled,
  onClick,
  size = 'lg',
}: {
  state: VoiceState;
  supported: boolean;
  enabled: boolean;
  onClick: () => void;
  size?: 'lg' | 'sm';
}) {
  const listening = state === 'listening' || state === 'requesting';
  const busy = state === 'processing';
  const unavailable = !supported || !enabled;
  const label = !supported
    ? 'Voice not supported in this browser'
    : !enabled
      ? 'Voice input disabled in settings'
      : listening
        ? 'Stop listening'
        : 'Start voice command';
  const dims = size === 'lg' ? 'size-16' : 'size-9';
  const icon = size === 'lg' ? 'size-6' : 'size-4';
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={listening}
      className={cn(
        'relative grid shrink-0 place-items-center rounded-full transition-all duration-200',
        dims,
        listening
          ? 'bg-accent text-accent-ink shadow-[0_0_0_6px_color-mix(in_oklab,var(--accent)_18%,transparent)]'
          : unavailable
            ? 'border border-line-strong bg-surface-2 text-faint'
            : 'border border-accent/40 bg-accent/10 text-accent hover:bg-accent/20',
      )}
    >
      {listening && <span className="animate-pulse-ring absolute inset-0 rounded-full bg-accent/40" aria-hidden />}
      {busy ? (
        <Loader2 className={cn(icon, 'animate-spin')} />
      ) : listening ? (
        <Square className={cn(size === 'lg' ? 'size-5' : 'size-3.5', 'fill-current')} />
      ) : unavailable ? (
        <MicOff className={icon} />
      ) : (
        <Mic className={icon} />
      )}
    </button>
  );
}
