import { AbsoluteFill, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Database, FileText, FolderKanban, Workflow } from 'lucide-react';
import { CommandBarMock } from '../components/CommandBarMock';
import { C, FONT } from '../theme';
import { clamp, easeInOut } from '../lib';

const CARDS = [
  { label: 'Projects', Icon: FolderKanban, color: C.accent, x: -560, y: -170, r: -8 },
  { label: 'Workflows', Icon: Workflow, color: C.violet, x: 520, y: -210, r: 7 },
  { label: 'Data', Icon: Database, color: C.amber, x: -470, y: 210, r: 6 },
  { label: 'Reports', Icon: FileText, color: C.pink, x: 560, y: 190, r: -6 },
];

export function Concept() {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const merge = interpolate(f, [150, 205], [0, 1], { ...clamp, easing: easeInOut });
  const headA = interpolate(f, [10, 30, 140, 160], [0, 1, 1, 0], clamp);
  const headB = interpolate(f, [200, 225], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', fontFamily: FONT }}>
      <div style={{ position: 'absolute', top: 130, fontSize: 64, fontWeight: 700, color: C.fg, opacity: headA, letterSpacing: -1.5, transform: `translateY(${(1 - headA) * 20}px)` }}>
        Your work is <span style={{ color: C.red }}>scattered</span>.
      </div>
      <div style={{ position: 'absolute', top: 130, fontSize: 64, fontWeight: 700, color: C.fg, opacity: headB, letterSpacing: -1.5, transform: `translateY(${(1 - headB) * 20}px)` }}>
        Four tools. <span style={{ color: C.accent }}>One command bar.</span>
      </div>

      {CARDS.map((c, i) => {
        const s = spring({ frame: f - 20 - i * 10, fps, config: { damping: 13, stiffness: 120 } });
        const float = Math.sin(f / 18 + i) * 10 * (1 - merge);
        const x = c.x * (1 - merge);
        const y = c.y * (1 - merge) + float + 40;
        const scale = s * (1 - merge * 0.75);
        // dashed "disconnected" lines before merge
        return (
          <div
            key={c.label}
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              transform: `translate(-50%, -50%) translate(${x}px, ${y}px) rotate(${c.r * (1 - merge)}deg) scale(${scale})`,
              opacity: s * (1 - interpolate(merge, [0.7, 1], [0, 1], clamp)),
              width: 330,
              padding: 28,
              borderRadius: 24,
              background: 'rgba(20,23,27,0.92)',
              border: `1.5px solid ${c.color}55`,
              boxShadow: `0 30px 60px rgba(0,0,0,0.5), 0 0 40px ${c.color}22`,
            }}
          >
            <div style={{ width: 64, height: 64, borderRadius: 18, display: 'grid', placeItems: 'center', background: `${c.color}1f`, color: c.color }}>
              <c.Icon size={34} />
            </div>
            <div style={{ marginTop: 20, fontSize: 36, fontWeight: 700, color: C.fg }}>{c.label}</div>
            <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 9 }}>
              {[0.9, 0.7, 0.5].map((w, k) => (
                <div key={k} style={{ height: 9, width: `${w * 100}%`, borderRadius: 5, background: C.lineStrong }} />
              ))}
            </div>
          </div>
        );
      })}

      {/* burst when merging */}
      {f > 195 && f < 240 && (
        <div style={{ position: 'absolute', width: 40 + (f - 195) * 30, height: 40 + (f - 195) * 30, borderRadius: '50%', border: `3px solid ${C.accent}`, opacity: 1 - (f - 195) / 45, top: '50%', left: '50%', transform: 'translate(-50%, -40%)' }} />
      )}

      <ConceptBar />
    </AbsoluteFill>
  );
}

function ConceptBar() {
  return (
    <Sequence from={200} layout="none">
      <div style={{ position: 'absolute', left: 0, right: 0, top: 480, display: 'flex', justifyContent: 'center' }}>
        <CommandBarMock
          mode="text"
          text="Ask VOICEOS anything…"
          typeFrom={25}
          typeDur={40}
          status={[{ f: 80, label: 'Projects · Workflows · Data · Reports', color: C.accent }]}
          width={1200}
        />
      </div>
    </Sequence>
  );
}
