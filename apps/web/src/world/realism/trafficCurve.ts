/** W05: rush-hour traffic by hour of day, and how jammed the avenues are. */

const smooth = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** 0..1 bump that is 1 between a and b and eases out over `ramp` hours either side. */
function plateau(h: number, a: number, b: number, ramp: number): number {
  if (h >= a && h <= b) return 1;
  return h < a ? smooth(1 - (a - h) / ramp) : smooth(1 - (h - b) / ramp);
}

/** Rush intensity 0..1: peaks 08:30-10:30 and 17:00-20:00. */
export function rushLevel(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  return Math.max(plateau(h, 8.5, 10.5, 1.5), plateau(h, 17, 20, 1.5));
}

/**
 * Traffic density multiplier 0.25..1.25 (1 = the everyday midday amount). Quiet at night,
 * lively by day, fullest in the rush.
 */
export function trafficDensity(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  const day = plateau(h, 7, 22, 2.5); // awake city
  const base = 0.25 + 0.6 * day;
  return base + 0.4 * rushLevel(h);
}

/** Jam level 0..1: how clogged the avenues are (only the busiest rush hours reach 1). */
export function jamLevel(hour: number): number {
  return rushLevel(hour);
}

/** Multiplier on cruising speed: down to 55% in a full jam. */
export function jamSpeedFactor(jam: number): number {
  return 1 - 0.45 * Math.min(1, Math.max(0, jam));
}

/**
 * Stop-and-go wave 0..1 for a car at route position `s` (m) at `time` (s): a slow compression
 * wave travelling backwards along the avenue, so queues form and dissolve.
 */
export function jamWave(s: number, time: number): number {
  return 0.5 + 0.5 * Math.sin(s * 0.045 + time * 0.35);
}

/** Final speed multiplier for a car in the current jam (1 when there is no jam). */
export function jamSpeedMultiplier(jam: number, s: number, time: number): number {
  if (jam <= 0.01) return 1;
  return jamSpeedFactor(jam) * (1 - 0.55 * jam * jamWave(s, time) ** 2);
}

/** Seconds a stuck car waits before honking: much shorter in a jam. */
export function honkDelay(jam: number): number {
  return 2 - 1.3 * Math.min(1, Math.max(0, jam));
}

/** Cooldown between a car's honks. */
export function honkCooldown(jam: number, rand: number): number {
  return (6 + rand * 3) * (1 - 0.65 * Math.min(1, Math.max(0, jam)));
}

/** How many of `max` cars should be on the road at this hour (at least 4 or `max`). */
export function activeCars(max: number, hour: number): number {
  const n = Math.round((max * trafficDensity(hour)) / 1.25);
  return Math.max(Math.min(4, max), Math.min(max, n));
}
