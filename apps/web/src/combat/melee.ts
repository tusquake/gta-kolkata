/**
 * Melee rules (pure): attack table, 3-hit punch combo, cooldowns, stamina cost and the cone hit
 * test. Controls: Period / left click = punch combo, Comma = kick, Shift+Period = heavy swing.
 * Everything is cartoon slapstick: targets stumble or tumble, nobody is hurt for real.
 */
export type AttackKind = 'punch1' | 'punch2' | 'punch3' | 'kick' | 'heavy';
export type AttackRequest = 'punch' | 'kick' | 'heavy';

export interface AttackSpec {
  kind: AttackKind;
  damage: number;
  /** Reach in metres from the player centre. */
  range: number;
  /** Half the cone angle (radians) in front of the player. */
  halfAngle: number;
  /** Seconds from the start of the swing to the moment it connects. */
  hitAt: number;
  /** Seconds until another attack may start. */
  total: number;
  stamina: number;
  /** Knockback distance (metres). */
  knock: number;
  /** Sends civilians tumbling (the stumble/fall animation) instead of a flinch. */
  knockdown: boolean;
}

const DEG = Math.PI / 180;
export const ATTACKS: Record<AttackKind, AttackSpec> = {
  punch1: {
    kind: 'punch1',
    damage: 8,
    range: 1.9,
    halfAngle: 50 * DEG,
    hitAt: 0.12,
    total: 0.32,
    stamina: 3,
    knock: 0.3,
    knockdown: false,
  },
  punch2: {
    kind: 'punch2',
    damage: 9,
    range: 1.9,
    halfAngle: 50 * DEG,
    hitAt: 0.12,
    total: 0.34,
    stamina: 3,
    knock: 0.4,
    knockdown: false,
  },
  punch3: {
    kind: 'punch3',
    damage: 13,
    range: 2.1,
    halfAngle: 55 * DEG,
    hitAt: 0.18,
    total: 0.55,
    stamina: 5,
    knock: 1.2,
    knockdown: true,
  },
  kick: {
    kind: 'kick',
    damage: 11,
    range: 2.3,
    halfAngle: 45 * DEG,
    hitAt: 0.2,
    total: 0.6,
    stamina: 5,
    knock: 1.4,
    knockdown: true,
  },
  heavy: {
    kind: 'heavy',
    damage: 22,
    range: 2.6,
    halfAngle: 70 * DEG,
    hitAt: 0.42,
    total: 1.0,
    stamina: 12,
    knock: 2.4,
    knockdown: true,
  },
};

/** After a punch finishes you have this long to chain the next one. */
export const COMBO_WINDOW = 0.7;

/**
 * Forward vector convention of the game: heading h faces (sin h, cos h).
 * True when the point (tx, tz) lies within `range` and inside the cone around `heading`.
 */
export function inCone(
  ox: number,
  oz: number,
  heading: number,
  tx: number,
  tz: number,
  range: number,
  halfAngle: number,
): boolean {
  const dx = tx - ox;
  const dz = tz - oz;
  const d = Math.hypot(dx, dz);
  if (d > range) return false;
  if (d < 0.45) return true; // standing on top of you
  const off = Math.atan2(dx, dz) - heading;
  return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) <= halfAngle;
}

/** Tracks the swing in progress, the combo chain and the cooldown. */
export class MeleeState {
  private t = 0; // seconds since the swing started
  private current: AttackSpec | null = null;
  private resolved = false;
  private comboStep = 0; // index of the NEXT punch in the chain
  private sinceEnd = Infinity;

  /** True while a swing is still in progress (cooldown). */
  get busy(): boolean {
    return this.current !== null;
  }

  get active(): AttackSpec | null {
    return this.current;
  }

  /** Which punch of the combo is next (0..2). */
  get nextCombo(): number {
    return this.sinceEnd <= COMBO_WINDOW ? this.comboStep : 0;
  }

  /**
   * Starts an attack if idle and `stamina` (points available) covers the cost.
   * Returns the spec, or null when busy or too tired.
   */
  start(req: AttackRequest, staminaAvailable: number): AttackSpec | null {
    if (this.current) return null;
    let kind: AttackKind;
    if (req === 'punch') {
      const step = this.nextCombo;
      kind = (['punch1', 'punch2', 'punch3'] as const)[step]!;
      this.comboStep = (step + 1) % 3;
    } else {
      kind = req;
      this.comboStep = 0;
    }
    const spec = ATTACKS[kind];
    if (staminaAvailable < spec.stamina) {
      if (req === 'punch') this.comboStep = 0;
      return null;
    }
    this.current = spec;
    this.t = 0;
    this.resolved = false;
    return spec;
  }

  /** Advances time. Returns the spec on the single frame the blow connects. */
  update(dt: number): AttackSpec | null {
    if (!this.current) {
      this.sinceEnd += dt;
      return null;
    }
    this.t += dt;
    let landed: AttackSpec | null = null;
    if (!this.resolved && this.t >= this.current.hitAt) {
      this.resolved = true;
      landed = this.current;
    }
    if (this.t >= this.current.total) {
      this.current = null;
      this.sinceEnd = 0;
    }
    return landed;
  }

  reset(): void {
    this.current = null;
    this.comboStep = 0;
    this.sinceEnd = Infinity;
  }
}
