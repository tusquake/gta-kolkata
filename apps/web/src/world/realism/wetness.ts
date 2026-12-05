/** W01: how soaked the streets are. Rises quickly in rain, dries slowly afterwards. */

/** Rain intensity (0..1) at which the ground is fully soaked. */
const SOAK_AT = 0.7;
/** Wetness gained per second while it rains harder than the current wetness. */
export const WET_RATE = 0.2;
/** Wetness lost per second when it is drier than the current wetness (about 100 s to dry). */
export const DRY_RATE = 0.01;

/** Target wetness for a rain intensity: drizzle (0.35) already soaks to about half. */
export function wetTarget(rain: number): number {
  return Math.min(1, Math.max(0, rain) / SOAK_AT);
}

/** Pure step: `wet` moves towards the rain's target, fast up and slow down. */
export function wetness(wet: number, rain: number, dt: number): number {
  const target = wetTarget(rain);
  if (target > wet) return Math.min(target, wet + WET_RATE * dt);
  return Math.max(target, wet - DRY_RATE * dt);
}

/** Puddles only show once the ground is properly wet, and shrink faster than the sheen fades. */
export function puddleAmount(wet: number): number {
  const t = Math.min(1, Math.max(0, (wet - 0.25) / 0.6));
  return t * t * (3 - 2 * t);
}
