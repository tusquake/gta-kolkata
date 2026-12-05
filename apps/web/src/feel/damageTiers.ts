/**
 * FL03: turns the body-damage counter (activities/fuel.ts `Damage`, 0..100) into visual tiers and
 * a power multiplier. Pure; feel/damageVisuals.ts applies the look and the hub applies the power.
 */
export type DamageTier = 'clean' | 'dented' | 'heavy' | 'wrecked';

export const TIER_ORDER: readonly DamageTier[] = ['clean', 'dented', 'heavy', 'wrecked'];

/** Damage fractions (0..1) at which each tier begins. */
export const TIER_AT = { dented: 0.18, heavy: 0.5, wrecked: 0.85 } as const;

export function tierOf(fraction: number): DamageTier {
  if (!(fraction > 0)) return 'clean';
  if (fraction >= TIER_AT.wrecked) return 'wrecked';
  if (fraction >= TIER_AT.heavy) return 'heavy';
  if (fraction >= TIER_AT.dented) return 'dented';
  return 'clean';
}

/** Engine power multiplier: only a wreck loses power. */
export function powerMultiplier(tier: DamageTier): number {
  return tier === 'wrecked' ? 0.5 : 1;
}

/** Smoke from the bonnet: puffs per second and how dark (0..1). */
export function smokeFor(tier: DamageTier): { rate: number; shade: number } {
  switch (tier) {
    case 'heavy':
      return { rate: 3, shade: 0.35 };
    case 'wrecked':
      return { rate: 9, shade: 0.85 };
    default:
      return { rate: 0, shade: 0 };
  }
}

/** Visual look of a tier: paint darkening and how far body parts are knocked out of place. */
export interface TierLook {
  /** Multiplier on paint colour (1 = untouched). */
  paint: number;
  /** Metres of random offset for body parts. */
  jitter: number;
  /** Radians of random tilt for body parts. */
  tilt: number;
  /** Extra tilt of the front (bonnet) parts, radians. */
  hood: number;
}

export function lookOf(tier: DamageTier): TierLook {
  switch (tier) {
    case 'dented':
      return { paint: 0.85, jitter: 0.012, tilt: 0.012, hood: 0 };
    case 'heavy':
      return { paint: 0.62, jitter: 0.03, tilt: 0.04, hood: 0.1 };
    case 'wrecked':
      return { paint: 0.42, jitter: 0.05, tilt: 0.07, hood: 0.2 };
    default:
      return { paint: 1, jitter: 0, tilt: 0, hood: 0 };
  }
}

/** Deterministic -1..1 from an integer, so the same car is dented the same way every time. */
export function seeded(n: number): number {
  let h = (n * 2654435761) | 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return (((h ^ (h >>> 16)) >>> 0) / 4294967295) * 2 - 1;
}
