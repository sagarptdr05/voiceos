import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Cpu, KeyRound, LayoutDashboard, Lock, Mic, Type, Zap, CloudOff } from 'lucide-react';
import { C, FONT, MONO } from '../theme';
import { clamp, ease } from '../lib';

const NODES = [
  { at: 20, title: 'You speak or type', sub: 'Mic or keyboard', Icon: Mic, color: C.accent },
  { at: 70, title: 'Speech → text', sub: 'Browser Web Speech API', Icon: Type, color: C.blue },
  { at: 150, title: 'Intent engine', sub: 'Local rules · entities', Icon: Cpu, color: C.violet },
  { at: 265, title: 'Real action', sub: 'Store + navigation', Icon: Zap, color: C.amber },
  { at: 320, title: 'Every screen updates', sub: 'Dashboard · reports', Icon: LayoutDashboard, color: C.green },
];
const X0 = 230;
const GAP = 365;
const Y = 360;

const CODE = [
  { t: '> parseCommand("Create a project called Nexus")', c: C.muted },
  { t: '{', c: C.fg },
  { t: '  intent:   "create_project",', c: C.violet },
  { t: '  name:     "Nexus",', c: C.accent },
  { t: '  priority: "medium"', c: C.amber },
  { t: '}', c: C.fg },
];

export function HowItWorks() {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const title = spring({ frame: f, fps, config: { damping: 16 } });
  const codeStart = 175;
  const totalChars = CODE.reduce((a, l) => a + l.t.length, 0);
  const shown = Math.round(interpolate(f, [codeStart, codeStart + 110], [0, totalChars], clamp));
  let budget = shown;

  return (
    <AbsoluteFill style={{ fontFamily: FONT }}>
      <div style={{ position: 'absolute', top: 80, width: '100%', textAlign: 'center', fontSize: 62, fontWeight: 700, color: C.fg, letterSpacing: -1.4, opacity: title, transform: `translateY(${(1 - title) * 30}px)` }}>
        How it <span style={{ color: C.accent }}>works</span>
      </div>

      {/* connectors */}
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <linearGradient id="lg" x1="0" x2="1">
            <stop offset="0" stopColor={C.accent} />
            <stop offset="1" stopColor={C.violet} />
          </linearGradient>
        </defs>
        {NODES.slice(1).map((n, i) => {
          const x1 = X0 + i * GAP + 120;
          const x2 = X0 + (i + 1) * GAP - 120;
          const p = interpolate(f, [n.at - 22, n.at], [0, 1], { ...clamp, easing: ease });
          return <line key={i} x1={x1} y1={Y} x2={x1 + (x2 - x1) * p} y2={Y} stroke="url(#lg)" strokeWidth={4} strokeLinecap="round" opacity={0.9} />;
        })}
        {/* travelling data packets once the chain is complete */}
        {f > 340 &&
          [0, 1].map((k) => {
            const t = ((f - 340 + k * 45) % 90) / 90;
            const x = X0 + 120 + t * (4 * GAP - 240);
            return <circle key={k} cx={x} cy={Y} r={9} fill={C.accentStrong} style={{ filter: `drop-shadow(0 0 12px ${C.accent})` }} />;
          })}
      </svg>

      {NODES.map((n, i) => {
        const s = spring({ frame: f - n.at, fps, config: { damping: 12, stiffness: 150 } });
        const glow = 0.5 + 0.5 * Math.sin((f - n.at) / 8);
        return (
          <div key={n.title} style={{ position: 'absolute', left: X0 + i * GAP, top: Y, transform: `translate(-50%, -50%) scale(${s})`, opacity: s, display: 'flex', flexDirection: 'column', alignItems: 'center', width: 300 }}>
            <div style={{ width: 150, height: 150, borderRadius: 40, display: 'grid', placeItems: 'center', background: `linear-gradient(145deg, ${n.color}26, ${C.surface2})`, border: `2px solid ${n.color}aa`, boxShadow: `0 0 ${30 + glow * 30}px ${n.color}55`, color: n.color }}>
              <n.Icon size={64} strokeWidth={1.8} />
            </div>
            <div style={{ position: 'absolute', top: 170, width: 300, textAlign: 'center' }}>
              <div style={{ fontSize: 30, fontWeight: 700, color: C.fg }}>{n.title}</div>
              <div style={{ marginTop: 6, fontSize: 21, color: C.muted }}>{n.sub}</div>
            </div>
            <div style={{ position: 'absolute', top: -40, fontFamily: MONO, fontSize: 18, color: n.color, letterSpacing: 2 }}>0{i + 1}</div>
          </div>
        );
      })}

      {/* parse result card */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: 585,
          width: 900,
          transform: `translateX(-50%) translateY(${(1 - spring({ frame: f - codeStart + 10, fps, config: { damping: 18 } })) * 40}px)`,
          opacity: interpolate(f, [codeStart - 10, codeStart + 5], [0, 1], clamp),
          padding: '26px 34px',
          borderRadius: 22,
          background: 'rgba(12,14,17,0.94)',
          border: `1.5px solid ${C.lineStrong}`,
          boxShadow: `0 30px 80px rgba(0,0,0,0.55), 0 0 60px ${C.violet}22`,
          fontFamily: MONO,
          fontSize: 27,
          lineHeight: 1.55,
        }}
      >
        <div style={{ position: 'absolute', top: -16, left: 30, padding: '4px 14px', borderRadius: 8, background: C.violet, color: '#120a26', fontFamily: FONT, fontSize: 17, fontWeight: 700 }}>INTENT + ENTITIES</div>
        {CODE.map((l, i) => {
          const take = Math.max(0, Math.min(l.t.length, budget));
          budget -= l.t.length;
          return (
            <div key={i} style={{ color: l.c, whiteSpace: 'pre', minHeight: 42 }}>
              {l.t.slice(0, take)}
              {take > 0 && take < l.t.length && <span style={{ background: C.accent, color: C.accent }}>▌</span>}
            </div>
          );
        })}
      </div>

      {/* badges */}
      <div style={{ position: 'absolute', top: 915, width: '100%', display: 'flex', justifyContent: 'center', gap: 22 }}>
        {[
          { t: 'No API keys', Icon: KeyRound, at: 395 },
          { t: 'No cloud AI', Icon: CloudOff, at: 410 },
          { t: 'Runs in your browser', Icon: Lock, at: 425 },
        ].map((b) => {
          const s = spring({ frame: f - b.at, fps, config: { damping: 11, stiffness: 180 } });
          return (
            <div key={b.t} style={{ opacity: s, transform: `scale(${s})`, display: 'flex', alignItems: 'center', gap: 10, padding: '12px 24px', borderRadius: 999, background: `${C.green}14`, border: `1.5px solid ${C.green}88`, color: C.green, fontSize: 24, fontWeight: 600 }}>
              <b.Icon size={24} /> {b.t}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}
