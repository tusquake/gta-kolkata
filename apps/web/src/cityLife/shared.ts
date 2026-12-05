/** Small pure helpers shared by the city-life modules. */

export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** 0 below a, 1 above b, smooth in between. */
export function smooth(a: number, b: number, v: number): number {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/** A 0..1 envelope over the day: ramps up a0..a1, holds, then ramps down b0..b1. */
export function dayWindow(hour: number, a0: number, a1: number, b0: number, b1: number): number {
  return smooth(a0, a1, hour) * (1 - smooth(b0, b1, hour));
}

/** A tiny deterministic generator (mulberry32) for placements that must be the same every run. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A point on a road: where it is, which way it runs and half its width. */
export interface RoadSample {
  x: number;
  z: number;
  tx: number;
  tz: number;
  half: number;
}

export interface PickOptions {
  /** Only roads at most this narrow (half width, m). */
  maxHalf?: number;
  /** Only roads at least this wide. */
  minHalf?: number;
  /** Minimum distance between two picks (m). */
  minGap: number;
  max: number;
  rng: () => number;
}

/** Picks well-spread road samples (random order, greedy by distance), the same for the same rng. */
export function pickSpots(samples: RoadSample[], o: PickOptions): RoadSample[] {
  const ok = samples.filter((s) => s.half <= (o.maxHalf ?? 99) && s.half >= (o.minHalf ?? 0));
  const order = ok.map((s, i) => ({ s, k: hash(i, o.rng()) })).sort((a, b) => a.k - b.k);
  const out: RoadSample[] = [];
  for (const { s } of order) {
    if (out.length >= o.max) break;
    if (out.every((p) => Math.hypot(p.x - s.x, p.z - s.z) >= o.minGap)) out.push(s);
  }
  return out;
}

function hash(i: number, r: number): number {
  return (r + i * 0.6180339887) % 1;
}
