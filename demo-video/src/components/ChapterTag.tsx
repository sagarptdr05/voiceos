import { interpolate, useCurrentFrame } from 'remotion';
import { C, FONT, MONO } from '../theme';
import { clamp, ease } from '../lib';

/** Top-left chapter marker: number + title with an accent bar wipe. */
export function ChapterTag({ n, title, color = C.accent, dur }: { n: string; title: string; color?: string; dur: number }) {
  const f = useCurrentFrame();
  const p = interpolate(f, [8, 26], [0, 1], { ...clamp, easing: ease });
  const out = interpolate(f, [dur - 16, dur - 4], [1, 0], clamp);
  return (
    <div style={{ position: 'absolute', left: 190, top: 22, display: 'flex', alignItems: 'center', gap: 14, fontFamily: FONT, opacity: out }}>
      <div style={{ width: 4, height: 34 * p, background: color, borderRadius: 2, boxShadow: `0 0 12px ${color}` }} />
      <span style={{ fontFamily: MONO, fontSize: 18, color, opacity: p, letterSpacing: 2 }}>{n}</span>
      <span style={{ fontSize: 24, fontWeight: 600, color: C.fg, opacity: p, transform: `translateX(${(1 - p) * -20}px)`, clipPath: `inset(0 ${(1 - p) * 100}% 0 0)` }}>
        {title}
      </span>
    </div>
  );
}
