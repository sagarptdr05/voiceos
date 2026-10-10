import type { ReactNode } from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { clamp } from '../lib';

/** Wraps a scene with a soft blur/scale entrance and a push-through exit. */
export function SceneShell({ dur, children, exit = true }: { dur: number; children: ReactNode; exit?: boolean }) {
  const f = useCurrentFrame();
  const inO = interpolate(f, [0, 12], [0, 1], clamp);
  const outO = exit ? interpolate(f, [dur - 12, dur], [1, 0], clamp) : 1;
  const outS = exit ? interpolate(f, [dur - 12, dur], [1, 1.05], clamp) : 1;
  const blur = interpolate(f, [0, 10], [10, 0], clamp) + (exit ? interpolate(f, [dur - 12, dur], [0, 12], clamp) : 0);
  return (
    <AbsoluteFill style={{ opacity: inO * outO, transform: `scale(${outS})`, filter: blur > 0.1 ? `blur(${blur}px)` : undefined }}>
      {children}
    </AbsoluteFill>
  );
}

/** Diagonal accent light-sweep used between scenes. */
export function Wipe({ color }: { color: string }) {
  const f = useCurrentFrame();
  const x = interpolate(f, [0, 18], [-60, 160], clamp);
  const o = interpolate(f, [0, 4, 14, 18], [0, 1, 1, 0], clamp);
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', opacity: o, mixBlendMode: 'screen' }}>
      <AbsoluteFill
        style={{
          background: `linear-gradient(105deg, transparent ${x - 22}%, ${color}55 ${x - 6}%, ${color}cc ${x}%, ${color}55 ${x + 6}%, transparent ${x + 22}%)`,
        }}
      />
    </AbsoluteFill>
  );
}
