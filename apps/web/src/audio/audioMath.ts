/** Pure audio helpers (no Web Audio) so they can be unit-tested. */

/** Full volume inside `ref`, fading smoothly to silence at `max`. */
export function distanceGain(d: number, ref: number, max: number): number {
  if (d <= ref) return 1;
  if (d >= max) return 0;
  const t = (d - ref) / (max - ref);
  return (1 - t) * (1 - t);
}

/** 16-step dhak rhythm: 0 = rest, 1 = deep thump, 2 = sharp stick crack. */
export const DHAK_PATTERN: readonly number[] = [1, 0, 2, 2, 1, 0, 2, 0, 1, 0, 2, 2, 1, 2, 2, 2];

/** Steps per second for a tempo given in beats per minute (4 steps per beat). */
export const stepsPerSecond = (bpm: number): number => (bpm / 60) * 4;

/** Engine tone: idle ~55 Hz rising with speed and throttle. */
export function engineFrequency(speedMs: number, throttle: number): number {
  return 55 + Math.min(speedMs, 30) * 4.2 + Math.max(0, throttle) * 22;
}

export function engineGain(driving: boolean, speedMs: number, throttle: number): number {
  if (!driving) return 0;
  return 0.05 + Math.min(speedMs / 30, 1) * 0.07 + Math.max(0, throttle) * 0.04;
}
