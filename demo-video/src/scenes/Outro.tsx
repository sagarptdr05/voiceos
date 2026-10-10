import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { LogoMark } from '../components/Logo';
import { C, FONT, MONO } from '../theme';
import { clamp } from '../lib';

const WORDS = [
  { t: 'Your workspace.', at: 55 },
  { t: 'Your voice.', at: 78 },
  { t: 'Your command.', at: 98 },
];

export function Outro() {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fadeOut = interpolate(f, [180, 208], [1, 0], clamp);
  const word = spring({ frame: f - 18, fps, config: { damping: 15 } });
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', fontFamily: FONT, opacity: fadeOut }}>
      <div style={{ position: 'absolute', width: 900, height: 900, borderRadius: '50%', background: `radial-gradient(circle, ${C.accent}22, transparent 65%)`, transform: `scale(${0.8 + 0.2 * Math.sin(f / 20)})` }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 40, transform: 'translateY(-60px)' }}>
        <LogoMark size={150} delay={0} />
        <div style={{ fontSize: 130, fontWeight: 800, letterSpacing: 14, color: C.fg, opacity: word, transform: `translateX(${(1 - word) * 40}px)`, clipPath: `inset(0 ${(1 - word) * 100}% 0 0)` }}>
          VOICE<span style={{ color: C.accent }}>OS</span>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 22, marginTop: 30, fontSize: 46, fontWeight: 600, transform: 'translateY(-40px)' }}>
        {WORDS.map((w, i) => {
          const s = spring({ frame: f - w.at, fps, config: { damping: 14 } });
          return (
            <span key={w.t} style={{ opacity: s, transform: `translateY(${(1 - s) * 30}px)`, color: i === 2 ? C.accent : C.fg, filter: `blur(${(1 - s) * 6}px)` }}>
              {w.t}
            </span>
          );
        })}
      </div>
      <div style={{ position: 'absolute', bottom: 150, fontFamily: MONO, fontSize: 24, color: C.muted, opacity: spring({ frame: f - 125, fps }) }}>
        npm run dev &nbsp;→&nbsp; <span style={{ color: C.accent }}>http://127.0.0.1:5173</span>
      </div>
    </AbsoluteFill>
  );
}
