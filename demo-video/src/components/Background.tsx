import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { C } from '../theme';

/** Living dark backdrop: drifting dot grid, slow glow orbs, vignette and film grain. */
export function Background({ hue = C.accent }: { hue?: string }) {
  const f = useCurrentFrame();
  const drift = (f * 0.25) % 28;
  const o1x = 30 + Math.sin(f / 140) * 12;
  const o1y = 25 + Math.cos(f / 170) * 10;
  const o2x = 75 + Math.cos(f / 160) * 10;
  const o2y = 75 + Math.sin(f / 120) * 8;
  return (
    <AbsoluteFill style={{ background: C.bg, overflow: 'hidden' }}>
      <AbsoluteFill
        style={{
          backgroundImage: 'radial-gradient(rgba(232,234,238,0.07) 1.2px, transparent 1.2px)',
          backgroundSize: '28px 28px',
          backgroundPosition: `${drift}px ${drift}px`,
          maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 80%)',
          WebkitMaskImage: 'radial-gradient(ellipse at center, black 30%, transparent 80%)',
        }}
      />
      <AbsoluteFill style={{ background: `radial-gradient(600px circle at ${o1x}% ${o1y}%, ${hue}22, transparent 70%)` }} />
      <AbsoluteFill style={{ background: `radial-gradient(700px circle at ${o2x}% ${o2y}%, ${C.violet}18, transparent 70%)` }} />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.65) 100%)' }} />
      <AbsoluteFill
        style={{
          opacity: interpolate(Math.sin(f * 1.7), [-1, 1], [0.035, 0.06]),
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
          backgroundPosition: `${(f * 37) % 160}px ${(f * 53) % 160}px`,
          mixBlendMode: 'overlay',
        }}
      />
    </AbsoluteFill>
  );
}
