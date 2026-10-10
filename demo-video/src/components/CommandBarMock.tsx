import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, FONT } from '../theme';
import { clamp } from '../lib';

/** Large motion-graphic replica of the VOICEOS command bar: mic pulse, waveform, typed transcript, status chip. */
export function CommandBarMock({
  text,
  typeFrom,
  typeDur,
  status,
  width = 1180,
  mode = 'voice',
}: {
  text: string;
  typeFrom: number;
  typeDur: number;
  status: { f: number; label: string; color: string }[];
  width?: number;
  mode?: 'voice' | 'text';
}) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame: f, fps, config: { damping: 16, stiffness: 110 } });
  const n = Math.round(interpolate(f, [typeFrom, typeFrom + typeDur], [0, text.length], clamp));
  const typed = text.slice(0, n);
  const listening = mode === 'voice' && f >= typeFrom - 20 && f < typeFrom + typeDur + 10;
  const st = [...status].reverse().find((s) => f >= s.f);
  const caret = Math.floor(f / 15) % 2 === 0 && n < text.length + 1;
  return (
    <div style={{ width, transform: `translateY(${(1 - enter) * 80}px) scale(${0.92 + 0.08 * enter})`, opacity: enter, fontFamily: FONT }}>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 22, height: 44 }}>
        {st && (
          <div
            key={st.label}
            style={{
              padding: '10px 22px',
              borderRadius: 999,
              border: `1.5px solid ${st.color}`,
              background: `${st.color}18`,
              color: st.color,
              fontSize: 22,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              transform: `scale(${spring({ frame: f - st.f, fps, config: { damping: 12, stiffness: 200 } })})`,
              boxShadow: `0 0 30px ${st.color}44`,
            }}
          >
            <span style={{ width: 10, height: 10, borderRadius: 5, background: st.color, boxShadow: `0 0 12px ${st.color}` }} />
            {st.label}
          </div>
        )}
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 22,
          padding: '18px 22px',
          borderRadius: 28,
          background: 'rgba(15,17,20,0.92)',
          border: `1.5px solid ${listening ? C.accent : C.lineStrong}`,
          boxShadow: listening ? `0 0 0 8px ${C.accent}1a, 0 30px 80px rgba(0,0,0,0.6), 0 0 80px ${C.accent}33` : '0 30px 80px rgba(0,0,0,0.6)',
        }}
      >
        <div style={{ position: 'relative', width: 72, height: 72 }}>
          {listening &&
            [0, 1].map((i) => {
              const r = ((f + i * 18) % 36) / 36;
              return <div key={i} style={{ position: 'absolute', inset: 0, borderRadius: 36, background: C.accent, opacity: 0.45 * (1 - r), transform: `scale(${1 + r * 0.9})` }} />;
            })}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: 36,
              display: 'grid',
              placeItems: 'center',
              background: listening ? C.accent : `${C.accent}1a`,
              border: `1.5px solid ${C.accent}88`,
            }}
          >
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke={listening ? '#04130f' : C.accent} strokeWidth="2" strokeLinecap="round">
              {mode === 'voice' ? (
                <>
                  <rect x="9" y="2" width="6" height="12" rx="3" />
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3" />
                </>
              ) : (
                <path d="M4 7V4h16v3M9 20h6M12 4v16" />
              )}
            </svg>
          </div>
        </div>
        <div style={{ flex: 1, fontSize: 38, color: typed ? C.fg : C.faint, letterSpacing: -0.4, fontWeight: 500, minHeight: 48, display: 'flex', alignItems: 'center' }}>
          {typed || (mode === 'voice' ? 'Listening…' : 'Type a command…')}
          {caret && <span style={{ display: 'inline-block', width: 3, height: 40, background: C.accent, marginLeft: 4 }} />}
        </div>
        {listening && (
          <div style={{ display: 'flex', gap: 5, alignItems: 'center', height: 50 }}>
            {Array.from({ length: 9 }, (_, i) => (
              <div key={i} style={{ width: 5, borderRadius: 3, background: C.accent, height: 12 + 34 * Math.abs(Math.sin(f / 3.2 + i * 0.9)) * (0.5 + 0.5 * Math.sin(f / 7 + i)) }} />
            ))}
          </div>
        )}
        <div style={{ padding: '14px 26px', borderRadius: 16, background: C.accent, color: '#04130f', fontSize: 24, fontWeight: 700 }}>↵ Run</div>
      </div>
    </div>
  );
}
