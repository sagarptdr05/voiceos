import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { LogoMark } from '../components/Logo';
import { C, FONT } from '../theme';
import { clamp, ease } from '../lib';

const TAG = ['Your', 'workspace.', 'Your', 'voice.', 'Your', 'command.'];

export function Intro() {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const word = 'VOICEOS';
  const ring = interpolate(f, [12, 70], [0, 1], { ...clamp, easing: ease });
  const exit = interpolate(f, [300, 330], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', fontFamily: FONT, transform: `scale(${1 + exit * 0.25})`, opacity: 1 - exit }}>
      {/* rising particles */}
      {Array.from({ length: 40 }, (_, i) => {
        const seed = (i * 9301 + 49297) % 233280;
        const x = (seed / 233280) * 1920;
        const speed = 0.6 + ((i * 7) % 10) / 10;
        const y = 1100 - ((f * speed * 2 + i * 57) % 1200);
        const s = 2 + (i % 4);
        return <div key={i} style={{ position: 'absolute', left: x, top: y, width: s, height: s, borderRadius: s, background: i % 3 ? C.accent : C.violet, opacity: 0.25 + (i % 5) * 0.08, boxShadow: `0 0 ${s * 3}px ${C.accent}` }} />;
      })}
      {/* expanding rings */}
      {[0, 1, 2].map((i) => {
        const r = interpolate(f, [12 + i * 10, 90 + i * 10], [0, 1], { ...clamp, easing: ease });
        return (
          <div key={i} style={{ position: 'absolute', width: 260 + r * (500 + i * 220), height: 260 + r * (500 + i * 220), borderRadius: '50%', border: `${2 - i * 0.5}px solid ${C.accent}`, opacity: (1 - r) * 0.5 + 0.06 * ring, top: '50%', left: '50%', transform: 'translate(-50%, -62%)' }} />
        );
      })}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', transform: 'translateY(-40px)' }}>
        <LogoMark size={190} delay={6} />
        <div style={{ marginTop: 46, display: 'flex', fontSize: 132, fontWeight: 800, color: C.fg, letterSpacing: interpolate(f, [40, 120], [60, 18], { ...clamp, easing: ease }) }}>
          {word.split('').map((ch, i) => {
            const s = spring({ frame: f - 40 - i * 4, fps, config: { damping: 14, stiffness: 140 } });
            return (
              <span key={i} style={{ display: 'inline-block', transform: `translateY(${(1 - s) * 60}px)`, opacity: s, filter: `blur(${(1 - s) * 8}px)`, background: i >= 5 ? `linear-gradient(180deg, ${C.accentStrong}, ${C.accent})` : undefined, WebkitBackgroundClip: i >= 5 ? 'text' : undefined, color: i >= 5 ? 'transparent' : C.fg }}>
                {ch}
              </span>
            );
          })}
        </div>
        <div style={{ marginTop: 18, display: 'flex', gap: 16, fontSize: 40, fontWeight: 500 }}>
          {TAG.map((w, i) => {
            const s = spring({ frame: f - 100 - i * 7, fps, config: { damping: 16 } });
            return (
              <span key={i} style={{ opacity: s, transform: `translateY(${(1 - s) * 24}px)`, color: i % 2 ? C.fg : C.muted }}>
                {w}
              </span>
            );
          })}
        </div>
        <div
          style={{
            marginTop: 36,
            padding: '12px 26px',
            borderRadius: 999,
            border: `1.5px solid ${C.accent}66`,
            background: `${C.accent}12`,
            color: C.accent,
            fontSize: 24,
            fontWeight: 600,
            letterSpacing: 4,
            textTransform: 'uppercase',
            opacity: spring({ frame: f - 160, fps }),
            transform: `scale(${0.8 + 0.2 * spring({ frame: f - 160, fps })})`,
          }}
        >
          AI Command Center · Product Demo
        </div>
      </div>
    </AbsoluteFill>
  );
}
