import { interpolate, useCurrentFrame } from 'remotion';
import { C, FONT } from '../theme';
import { FPS, SCENES } from '../timeline';

/** Subtitles synced to the voiceover: each line is split into short chunks timed by character count. */
function chunks(text: string): string[] {
  const words = text.split(' ');
  const out: string[] = [];
  let cur: string[] = [];
  for (const w of words) {
    cur.push(w);
    const len = cur.join(' ').length;
    if (len > 42 || (/[.,:!?]$/.test(w) && len > 22)) {
      out.push(cur.join(' '));
      cur = [];
    }
  }
  if (cur.length) out.push(cur.join(' '));
  return out;
}

export function Captions() {
  const f = useCurrentFrame();
  for (const s of SCENES) {
    const start = s.from + s.voAt;
    const end = start + s.voDur * FPS;
    if (f < start - 2 || f > end + 10) continue;
    const parts = chunks(s.text);
    const total = parts.reduce((a, p) => a + p.length, 0);
    let t = start;
    for (const p of parts) {
      const d = (p.length / total) * (end - start);
      if (f >= t && f < t + d + (p === parts[parts.length - 1] ? 10 : 0)) {
        const local = f - t;
        const o = interpolate(local, [0, 5], [0, 1], { extrapolateRight: 'clamp' });
        const words = p.split(' ');
        return (
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 34, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
            <div
              style={{
                fontFamily: FONT,
                fontSize: 34,
                fontWeight: 600,
                color: C.fg,
                padding: '12px 26px',
                borderRadius: 14,
                background: 'rgba(7,8,10,0.78)',
                border: `1px solid ${C.line}`,
                backdropFilter: 'blur(8px)',
                opacity: o,
                transform: `translateY(${(1 - o) * 8}px)`,
                letterSpacing: -0.3,
              }}
            >
              {words.map((w, i) => {
                // karaoke-style highlight that sweeps across the words
                const wp = interpolate(local, [(i / words.length) * d, ((i + 1) / words.length) * d], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
                return (
                  <span key={i} style={{ color: wp > 0.5 ? C.fg : C.muted, transition: 'none' }}>
                    {w}
                    {i < words.length - 1 ? ' ' : ''}
                  </span>
                );
              })}
            </div>
          </div>
        );
      }
      t += d;
    }
  }
  return null;
}
