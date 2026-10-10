import type { ReactNode } from 'react';
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, FONT } from '../theme';
import { camera, clamp, type CamKey } from '../lib';

export interface Shot {
  src: string;
  from: number; // frame (scene-relative) at which this shot starts cross-fading in
  fade?: number;
}

export interface CalloutDef {
  from: number;
  to: number;
  x: number; // normalized center of the highlighted region
  y: number;
  w: number; // normalized size
  h: number;
  label: string;
  side?: 'top' | 'bottom' | 'left' | 'right';
  color?: string;
}

export const WIN = { w: 1540, h: 904, left: 190, top: 62 }; // viewport = 1540×866 (exact 16:9)

/** Browser-style window showing captured app screens with an animated camera and tracked callouts. */
export function AppWindow({
  shots,
  cam,
  callouts = [],
  url = '127.0.0.1:5173',
  enterFrom = 'bottom',
  children,
}: {
  shots: Shot[];
  cam: CamKey[];
  callouts?: CalloutDef[];
  url?: string;
  enterFrom?: 'bottom' | 'right' | 'left';
  children?: ReactNode;
}) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame: f, fps, config: { damping: 18, stiffness: 90, mass: 1 } });
  const { cx, cy, z } = camera(f, cam);
  const BAR = 38;
  const W = WIN.w;
  const H = WIN.h - BAR;

  const tx = enterFrom === 'right' ? (1 - enter) * 500 : enterFrom === 'left' ? (enter - 1) * 500 : 0;
  const ty = enterFrom === 'bottom' ? (1 - enter) * 260 : 0;
  const rotX = (1 - enter) * 18;
  const rotY = enterFrom === 'right' ? (1 - enter) * -16 : enterFrom === 'left' ? (1 - enter) * 16 : 0;

  // Screen position (inside the viewport) of a normalized source point under the current camera.
  const toScreen = (px: number, py: number) => ({ x: W / 2 + (px - cx) * W * z, y: H / 2 + (py - cy) * H * z });

  return (
    <div style={{ position: 'absolute', inset: 0, perspective: 2200 }}>
      <div
        style={{
          position: 'absolute',
          left: WIN.left,
          top: WIN.top,
          width: WIN.w,
          height: WIN.h,
          borderRadius: 18,
          overflow: 'hidden',
          background: C.surface,
          border: `1px solid ${C.lineStrong}`,
          boxShadow: `0 40px 120px rgba(0,0,0,0.65), 0 0 0 1px rgba(255,255,255,0.03), 0 0 80px ${C.accent}14`,
          transform: `translate(${tx}px, ${ty}px) rotateX(${rotX}deg) rotateY(${rotY}deg) scale(${0.9 + 0.1 * enter})`,
          opacity: enter,
          fontFamily: FONT,
        }}
      >
        {/* Title bar */}
        <div style={{ height: BAR, display: 'flex', alignItems: 'center', gap: 8, padding: '0 16px', background: '#0c0e11', borderBottom: `1px solid ${C.line}` }}>
          {['#ff5f57', '#febc2e', '#28c840'].map((c) => (
            <div key={c} style={{ width: 12, height: 12, borderRadius: 6, background: c, opacity: 0.85 }} />
          ))}
          <div style={{ margin: '0 auto', padding: '5px 90px', borderRadius: 8, background: C.surface2, color: C.faint, fontSize: 14, border: `1px solid ${C.line}` }}>
            🔒 {url}
          </div>
          <div style={{ width: 52 }} />
        </div>
        {/* Viewport */}
        <div style={{ position: 'relative', width: W, height: H, overflow: 'hidden', background: C.bg }}>
          {shots.map((s, i) => {
            const fade = s.fade ?? 14;
            const next = shots[i + 1];
            const op =
              i === 0
                ? next
                  ? interpolate(f, [next.from, next.from + (next.fade ?? 14)], [1, 0], clamp)
                  : 1
                : interpolate(f, [s.from, s.from + fade], [0, 1], clamp) *
                  (next ? interpolate(f, [next.from, next.from + (next.fade ?? 14)], [1, 0], clamp) : 1);
            if (op <= 0) return null;
            return (
              <Img
                key={s.src + i}
                src={staticFile(`shots/${s.src}.jpg`)}
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: W,
                  height: H,
                  objectFit: 'cover',
                  objectPosition: 'top',
                  opacity: op,
                  transformOrigin: 'center',
                  transform: `scale(${z}) translate(${(0.5 - cx) * W}px, ${(0.5 - cy) * H}px)`,
                }}
              />
            );
          })}
          {callouts.map((c, i) => (
            <Callout key={i} c={c} frame={f} toScreen={toScreen} z={z} W={W} H={H} />
          ))}
          {children}
        </div>
      </div>
    </div>
  );
}

function Callout({ c, frame, toScreen, z, W, H }: { c: CalloutDef; frame: number; toScreen: (x: number, y: number) => { x: number; y: number }; z: number; W: number; H: number }) {
  const local = frame - c.from;
  if (frame < c.from - 1 || frame > c.to + 12) return null;
  const inP = interpolate(local, [0, 14], [0, 1], { ...clamp, easing: (t) => 1 - Math.pow(1 - t, 3) });
  const outP = interpolate(frame, [c.to, c.to + 12], [1, 0], clamp);
  const o = inP * outP;
  const color = c.color ?? C.accent;
  const p = toScreen(c.x, c.y);
  const w = c.w * W * z;
  const h = c.h * H * z;
  const side = c.side ?? 'top';
  const pulse = 0.5 + 0.5 * Math.sin(frame / 6);
  const labelPos: React.CSSProperties =
    side === 'top'
      ? { left: p.x, top: p.y - h / 2 - 16, transform: `translate(-50%, -100%) translateY(${(1 - inP) * 14}px)` }
      : side === 'bottom'
        ? { left: p.x, top: p.y + h / 2 + 16, transform: `translate(-50%, 0) translateY(${(1 - inP) * -14}px)` }
        : side === 'left'
          ? { left: p.x - w / 2 - 18, top: p.y, transform: `translate(-100%, -50%) translateX(${(1 - inP) * 14}px)` }
          : { left: p.x + w / 2 + 18, top: p.y, transform: `translate(0, -50%) translateX(${(1 - inP) * -14}px)` };
  return (
    <>
      <div
        style={{
          position: 'absolute',
          left: p.x - (w / 2) * (0.9 + 0.1 * inP) - 6,
          top: p.y - (h / 2) * (0.9 + 0.1 * inP) - 6,
          width: w * (0.9 + 0.1 * inP) + 12,
          height: h * (0.9 + 0.1 * inP) + 12,
          borderRadius: 14,
          border: `2.5px solid ${color}`,
          boxShadow: `0 0 ${18 + pulse * 18}px ${color}88, inset 0 0 24px ${color}22`,
          background: `${color}0d`,
          opacity: o,
        }}
      />
      <div
        style={{
          position: 'absolute',
          ...labelPos,
          opacity: o,
          padding: '10px 18px',
          borderRadius: 12,
          background: 'rgba(12,14,17,0.92)',
          border: `1.5px solid ${color}`,
          color: C.fg,
          fontSize: 24,
          fontWeight: 600,
          letterSpacing: -0.2,
          whiteSpace: 'nowrap',
          boxShadow: `0 10px 30px rgba(0,0,0,0.5), 0 0 24px ${color}44`,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <span style={{ width: 9, height: 9, borderRadius: 5, background: color, boxShadow: `0 0 10px ${color}` }} />
        {c.label}
      </div>
    </>
  );
}
