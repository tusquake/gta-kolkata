import type { Rng } from './types';

/** Small deterministic PRNG (mulberry32). */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Triangle wave in [0,1] with the given period (seconds). */
export function triangle(t: number, period: number): number {
  const p = (((t / period) % 1) + 1) % 1;
  return p < 0.5 ? p * 2 : 2 - p * 2;
}

export function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.min(items.length - 1, Math.floor(rng() * items.length))]!;
}

export function rangeInt(rng: Rng, lo: number, hi: number): number {
  return lo + Math.floor(rng() * (hi - lo + 1));
}

const round5 = (n: number): number => Math.round(n / 5) * 5;

/**
 * Reward within the recommended range: a won game pays min..max by `frac` (0..1);
 * a lost game pays a small consolation (up to half the minimum).
 */
export function calcReward(range: readonly [number, number], frac: number, won: boolean): number {
  const f = clamp(frac, 0, 1);
  if (won) return round5(lerp(range[0], range[1], f));
  return round5(range[0] * 0.5 * f);
}

export const FIXED_DT = 1 / 60;
