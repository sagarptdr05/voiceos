import { interpolate, useCurrentFrame } from 'remotion';
import { clamp, easeInOut } from '../lib';
import { C } from '../theme';

export interface CursorKey {
  f: number;
  x: number;
  y: number;
  click?: boolean;
}

/** Animated pointer that glides between points and shows a ripple on clicks (window-viewport coordinates). */
export function Cursor({ keys }: { keys: CursorKey[] }) {
  const f = useCurrentFrame();
  let a = keys[0];
  let b = keys[0];
  for (let i = 0; i < keys.length; i++) if (f >= keys[i].f) [a, b] = [keys[i], keys[Math.min(keys.length - 1, i + 1)]];
  const t = a.f === b.f ? 1 : interpolate(f, [a.f, b.f], [0, 1], { ...clamp, easing: easeInOut });
  const x = a.x + (b.x - a.x) * t;
  const y = a.y + (b.y - a.y) * t;
  const appear = interpolate(f, [keys[0].f - 8, keys[0].f], [0, 1], clamp);
  const lastClick = [...keys].reverse().find((k) => k.click && f >= k.f);
  const since = lastClick ? f - lastClick.f : 99;
  const press = since < 6 ? 0.85 : 1;
  return (
    <div style={{ position: 'absolute', left: x, top: y, opacity: appear, pointerEvents: 'none', zIndex: 20 }}>
      {since < 24 && (
        <div
          style={{
            position: 'absolute',
            left: -30,
            top: -30,
            width: 60,
            height: 60,
            borderRadius: 30,
            border: `3px solid ${C.accent}`,
            transform: `scale(${0.3 + since / 14})`,
            opacity: 1 - since / 24,
          }}
        />
      )}
      <svg width="36" height="36" viewBox="0 0 24 24" style={{ transform: `scale(${press})`, transformOrigin: '4px 3px', filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.6))' }}>
        <path d="M4 3l14 7-6 1.6L9.4 18z" fill="#fff" stroke="#111" strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
    </div>
  );
}
