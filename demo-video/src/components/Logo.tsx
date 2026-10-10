import { spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { C } from '../theme';

/** Animated VOICEOS mark: five waveform bars that spring in, then breathe like a voice signal. */
export function LogoMark({ size = 160, delay = 0, live = true }: { size?: number; delay?: number; live?: boolean }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const base = [0.32, 0.6, 0.92, 0.6, 0.32];
  const box = spring({ frame: f - delay, fps, config: { damping: 15, stiffness: 120 } });
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.28,
        background: `linear-gradient(145deg, ${C.surface2}, #0b0d10)`,
        border: `1.5px solid ${C.lineStrong}`,
        boxShadow: `0 0 ${size * 0.5}px ${C.accent}33, inset 0 1px 0 rgba(255,255,255,0.06)`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: size * 0.07,
        transform: `scale(${box})`,
      }}
    >
      {base.map((h, i) => {
        const s = spring({ frame: f - delay - 6 - i * 3, fps, config: { damping: 10, stiffness: 160 } });
        const wobble = live ? 0.78 + 0.22 * Math.sin((f - delay) / 4.5 + i * 1.3) : 1;
        return (
          <div
            key={i}
            style={{
              width: size * 0.075,
              height: size * 0.62 * h * s * wobble,
              borderRadius: size,
              background: `linear-gradient(180deg, ${C.accentStrong}, ${C.accent})`,
              boxShadow: `0 0 ${size * 0.08}px ${C.accent}`,
            }}
          />
        );
      })}
    </div>
  );
}
