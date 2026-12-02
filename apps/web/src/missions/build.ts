import type { Step } from './runner';
import type { Pos } from './sites';

/** Small builders so mission data stays readable. Bengali text is optional (`bn`). */
interface Opts {
  bn?: string;
  vehicle?: string;
  r?: number;
}

export const go = (id: string, text: string, p: Pos, o: Opts = {}): Step => ({
  id,
  text,
  textBn: o.bn,
  kind: 'goto',
  target: { x: p.x, z: p.z, r: o.r ?? 10 },
  vehicle: o.vehicle,
});

export const stay = (id: string, text: string, p: Pos, seconds: number, o: Opts = {}): Step => ({
  id,
  text,
  textBn: o.bn,
  kind: 'dwell',
  target: { x: p.x, z: p.z, r: o.r ?? 10 },
  seconds,
  vehicle: o.vehicle,
});

export const happen = (
  id: string,
  text: string,
  event: string,
  o: { bn?: string; count?: number } = {},
): Step => ({
  id,
  text,
  textBn: o.bn,
  kind: 'event',
  event,
  count: o.count,
});

export const gather = (
  id: string,
  text: string,
  points: Pos[],
  o: { bn?: string; radius?: number } = {},
): Step => ({
  id,
  text,
  textBn: o.bn,
  kind: 'collect',
  radius: o.radius ?? 5,
  points: points.map((p) => ({ x: p.x, z: p.z })),
});

export const wait = (id: string, text: string, seconds: number, bn?: string): Step => ({
  id,
  text,
  textBn: bn,
  kind: 'timer',
  seconds,
});

/** Evenly spaced points on a circle around a centre (for scattered collectibles). */
export function ring(c: Pos, radius: number, n: number, phase = 0): Pos[] {
  return Array.from({ length: n }, (_, i) => {
    const a = phase + (i / n) * Math.PI * 2;
    return { x: c.x + Math.cos(a) * radius, z: c.z + Math.sin(a) * radius };
  });
}
