import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { FileText, KeyRound, Lock, Mic, ShieldAlert, Workflow } from 'lucide-react';
import { C, FONT } from '../theme';
import { clamp } from '../lib';

const TILES = [
  { t: 'Voice-first', d: 'Speak or type any command', Icon: Mic, color: C.accent },
  { t: 'Private & local', d: 'Data never leaves the browser', Icon: Lock, color: C.green },
  { t: 'No API keys', d: 'Deterministic rules engine', Icon: KeyRound, color: C.amber },
  { t: 'Visual workflows', d: 'Generated from plain English', Icon: Workflow, color: C.violet },
  { t: 'Risk analysis', d: 'Clear, fixed thresholds', Icon: ShieldAlert, color: C.red },
  { t: 'Print-ready reports', d: 'Save as PDF in one click', Icon: FileText, color: C.pink },
];

export function Recap() {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const phone = spring({ frame: f - 5, fps, config: { damping: 16, stiffness: 90 } });
  const swap = interpolate(f, [170, 186], [0, 1], clamp);
  const scrollY = interpolate(f, [30, 160], [0, -120], clamp);
  const heading = spring({ frame: f - 10, fps });
  return (
    <AbsoluteFill style={{ fontFamily: FONT }}>
      {/* phone */}
      <div
        style={{
          position: 'absolute',
          left: 230,
          top: 110,
          width: 400,
          height: 846,
          borderRadius: 64,
          padding: 14,
          background: 'linear-gradient(160deg, #2a2f37, #101216)',
          boxShadow: `0 50px 120px rgba(0,0,0,0.7), 0 0 80px ${C.accent}22`,
          transform: `perspective(1600px) rotateY(${(1 - phone) * -35 + 12}deg) translateX(${(1 - phone) * -300}px)`,
          opacity: phone,
        }}
      >
        <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 52, overflow: 'hidden', background: C.bg }}>
          <Img src={staticFile('shots/mobile_dashboard.jpg')} style={{ position: 'absolute', width: '100%', transform: `translateY(${scrollY}px)`, opacity: 1 - swap }} />
          <Img src={staticFile('shots/mobile_risk.jpg')} style={{ position: 'absolute', width: '100%', opacity: swap }} />
          <div style={{ position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)', width: 110, height: 30, borderRadius: 20, background: '#000' }} />
        </div>
      </div>

      <div style={{ position: 'absolute', left: 760, top: 150, opacity: heading, transform: `translateY(${(1 - heading) * 24}px)` }}>
        <div style={{ fontSize: 22, letterSpacing: 4, color: C.accent, fontWeight: 600, textTransform: 'uppercase' }}>Why VOICEOS</div>
        <div style={{ marginTop: 10, fontSize: 60, fontWeight: 700, color: C.fg, letterSpacing: -1.4 }}>Built for how you work.</div>
      </div>
      <div style={{ position: 'absolute', left: 760, top: 330, display: 'grid', gridTemplateColumns: 'repeat(2, 460px)', gap: 26 }}>
        {TILES.map((tile, i) => {
          const s = spring({ frame: f - 30 - i * 12, fps, config: { damping: 14, stiffness: 140 } });
          return (
            <div
              key={tile.t}
              style={{
                opacity: s,
                transform: `translateY(${(1 - s) * 40}px) scale(${0.9 + 0.1 * s})`,
                display: 'flex',
                gap: 20,
                alignItems: 'center',
                padding: 24,
                borderRadius: 22,
                background: 'rgba(15,17,20,0.9)',
                border: `1.5px solid ${C.line}`,
                boxShadow: `0 20px 50px rgba(0,0,0,0.4)`,
              }}
            >
              <div style={{ width: 68, height: 68, borderRadius: 18, display: 'grid', placeItems: 'center', background: `${tile.color}1f`, color: tile.color, flexShrink: 0, boxShadow: `0 0 24px ${tile.color}33` }}>
                <tile.Icon size={34} />
              </div>
              <div>
                <div style={{ fontSize: 29, fontWeight: 700, color: C.fg }}>{tile.t}</div>
                <div style={{ marginTop: 4, fontSize: 20, color: C.muted }}>{tile.d}</div>
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}
