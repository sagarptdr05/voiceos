import { Easing, interpolate, spring } from 'remotion';

export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
export const ease = Easing.bezier(0.22, 1, 0.36, 1);
export const easeInOut = Easing.inOut(Easing.cubic);

/** 0→1 over [start, start+dur] with ease-out. */
export const prog = (frame: number, start: number, dur: number, easing = ease) =>
  interpolate(frame, [start, start + dur], [0, 1], { ...clamp, easing });

export const pop = (frame: number, fps: number, delay = 0, damping = 14) =>
  spring({ frame: frame - delay, fps, config: { damping, stiffness: 140, mass: 0.8 } });

/** Fade in at start, fade out at end of a span. */
export const inOut = (frame: number, dur: number, fadeIn = 12, fadeOut = 12) =>
  interpolate(frame, [0, fadeIn, dur - fadeOut, dur], [0, 1, 1, 0], clamp);

export interface CamKey {
  f: number;
  cx: number;
  cy: number;
  z: number;
}

/** Interpolate a camera path with smooth easing between keyframes; clamps so edges never show. */
export function camera(frame: number, keys: CamKey[]) {
  let k0 = keys[0];
  let k1 = keys[0];
  for (let i = 0; i < keys.length; i++) {
    if (frame >= keys[i].f) {
      k0 = keys[i];
      k1 = keys[Math.min(keys.length - 1, i + 1)];
    }
  }
  const t = k1.f === k0.f ? 1 : interpolate(frame, [k0.f, k1.f], [0, 1], { ...clamp, easing: easeInOut });
  const z = k0.z + (k1.z - k0.z) * t;
  const lim = (v: number) => Math.min(1 - 0.5 / z, Math.max(0.5 / z, v));
  return { cx: lim(k0.cx + (k1.cx - k0.cx) * t), cy: lim(k0.cy + (k1.cy - k0.cy) * t), z };
}
