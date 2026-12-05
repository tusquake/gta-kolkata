/** CL05 dawn walkers and yoga on the Maidan, pure schedule and paths. */
import type { Pose } from '../characters/characterModel';
import { clamp01, dayWindow } from './shared';

export interface MaidanPlan {
  /** People in the yoga group (0 or 3..6). */
  yoga: number;
  joggers: number;
  walkers: number;
}

/** Who is out when: 05:00 to 07:30, thinning in heavy rain. */
export function maidanPlan(hour: number, rain: number): MaidanPlan {
  const env = dayWindow(hour, 5, 5.5, 7, 7.5) * (rain > 0.6 ? 0 : 1 - clamp01(rain) * 0.5);
  if (env < 0.12) return { yoga: 0, joggers: 0, walkers: 0 };
  return {
    yoga: Math.max(3, Math.round(env * 6)),
    joggers: Math.round(env * 3),
    walkers: Math.round(env * 3),
  };
}

const POSES: Pose[] = ['arms-up', 'tree', 'warrior', 'bend', 'lotus'];
export const POSE_LEN = 8;

/** The group moves through the same pose together, each person a beat behind the one before. */
export function yogaPose(t: number, i: number): { pose: Pose; u: number } {
  const c = Math.max(0, t - i * 0.35);
  const k = Math.floor(c / POSE_LEN);
  return { pose: POSES[k % POSES.length]!, u: (c % POSE_LEN) / POSE_LEN };
}

/** Where person i of n sits in a yoga circle of radius r around (cx, cz), facing the middle. */
export function yogaSlot(
  cx: number,
  cz: number,
  i: number,
  n: number,
  r = 3.2,
): { x: number; z: number; heading: number } {
  const a = (i / Math.max(1, n)) * Math.PI * 2;
  return {
    x: cx + Math.cos(a) * r,
    z: cz + Math.sin(a) * r,
    heading: Math.atan2(-Math.cos(a), -Math.sin(a)),
  };
}

/** A point on a rectangular loop of half sizes (hx, hz) around a centre, at distance s along it. */
export function rectLoop(
  cx: number,
  cz: number,
  hx: number,
  hz: number,
  s: number,
): { x: number; z: number; heading: number } {
  const w = hx * 2;
  const h = hz * 2;
  const per = 2 * (w + h);
  let u = ((s % per) + per) % per;
  if (u < w) return { x: cx - hx + u, z: cz - hz, heading: Math.PI / 2 };
  u -= w;
  if (u < h) return { x: cx + hx, z: cz - hz + u, heading: 0 };
  u -= h;
  if (u < w) return { x: cx + hx - u, z: cz + hz, heading: -Math.PI / 2 };
  u -= w;
  return { x: cx - hx, z: cz + hz - u, heading: Math.PI };
}

export const JOG_SPEED = 2.9;
export const WALK_SPEED = 1.3;

/** Distance along the loop for runner k at time t (joggers faster; each starts spread out). */
export function loopDistance(t: number, k: number, jogger: boolean, perimeter: number): number {
  const v = jogger ? JOG_SPEED : WALK_SPEED;
  return (t * v + (k * perimeter) / 5 + (jogger ? 0 : perimeter / 2)) % perimeter;
}
