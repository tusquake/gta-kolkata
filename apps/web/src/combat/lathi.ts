import { plazaOf, type Pos } from '../missions/sites';
import type { AttackSpec } from './melee';

/**
 * Bamboo lathi (pure model): a few sticks lie at fixed spots around chai stalls and lanes. Walk
 * over one to pick it up (no key needed). While held, swings reach farther and hit harder; the
 * lathi cracks after LATHI_DURABILITY connecting swings. Cartoon rules: nobody is hurt for real.
 */
export const LATHI_DURABILITY = 14;
export const LATHI_PICKUP_RADIUS = 1.9;
/** Seconds before a collected lathi lies at its spot again. */
export const LATHI_RESPAWN = 150;
export const LATHI_DAMAGE_MUL = 1.6;
export const LATHI_RANGE_BONUS = 0.7;

export interface LathiSpot extends Pos {
  id: string;
  /** Where it lies (English, for the toast). */
  where: string;
}

/** Plaza edges beside chai stalls and lane mouths (all walkable plaza points). */
export const LATHI_SPOTS: readonly LathiSpot[] = [
  {
    id: 'lathi-gariahat',
    where: 'beside the Gariahat chai stall',
    ...plazaOf('gariahat-crossing', -20, 11),
  },
  { id: 'lathi-kumartuli', where: 'at the Kumartuli lane mouth', ...plazaOf('kumartuli', -15, 12) },
  {
    id: 'lathi-coffee-house',
    where: 'near the Coffee House steps',
    ...plazaOf('coffee-house', 15, 12),
  },
  {
    id: 'lathi-sealdah',
    where: 'by the Sealdah tea corner',
    ...plazaOf('sealdah-station', 19, 14),
  },
  {
    id: 'lathi-college-st',
    where: 'on College Street, by the book stalls',
    ...plazaOf('presidency-senate-house', -22, 12),
  },
];

/** The attack as modified by the lathi: longer reach, more damage and knock, a bit cheaper. */
export function lathiSpec(spec: AttackSpec): AttackSpec {
  return {
    ...spec,
    damage: Math.round(spec.damage * LATHI_DAMAGE_MUL * 10) / 10,
    range: spec.range + LATHI_RANGE_BONUS,
    knock: spec.knock * 1.3,
    stamina: Math.max(1, Math.round(spec.stamina * 0.8)),
  };
}

/** The lathi in the player's hand. */
export class LathiKit {
  durability = 0;

  get held(): boolean {
    return this.durability > 0;
  }

  /** Picks up a fresh lathi. Returns false when one is already held (keep what you have). */
  pickUp(): boolean {
    if (this.held) return false;
    this.durability = LATHI_DURABILITY;
    return true;
  }

  /** A swing connected. Returns true when the lathi broke on this blow. */
  use(): boolean {
    if (!this.held) return false;
    this.durability -= 1;
    return this.durability <= 0;
  }

  /** Fraction of durability left, 0..1. */
  get fraction(): number {
    return this.durability / LATHI_DURABILITY;
  }

  drop(): void {
    this.durability = 0;
  }
}

/** Which spots still have their stick lying there (collected ones return after a while). */
export class LathiSpots {
  private readonly timers = new Map<string, number>();

  constructor(readonly spots: readonly LathiSpot[] = LATHI_SPOTS) {}

  available(id: string): boolean {
    return !this.timers.has(id);
  }

  take(id: string): void {
    this.timers.set(id, LATHI_RESPAWN);
  }

  update(dt: number): void {
    for (const [id, t] of this.timers) {
      if (t - dt <= 0) this.timers.delete(id);
      else this.timers.set(id, t - dt);
    }
  }

  /** The nearest available spot within the pickup radius, or null. */
  nearby(x: number, z: number, radius = LATHI_PICKUP_RADIUS): LathiSpot | null {
    let best: LathiSpot | null = null;
    let bd = radius;
    for (const s of this.spots) {
      if (!this.available(s.id)) continue;
      const d = Math.hypot(s.x - x, s.z - z);
      if (d <= bd) {
        bd = d;
        best = s;
      }
    }
    return best;
  }

  reset(): void {
    this.timers.clear();
  }
}
