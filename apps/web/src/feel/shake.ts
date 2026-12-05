/**
 * FL04: camera shake envelope and hit-stop. Pure. Both are switched off by the reducedMotion
 * accessibility setting (`enabled = false`): nothing is added and every sample is zero.
 */
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export interface ShakeSample {
  x: number;
  y: number;
  /** Roll in radians. */
  roll: number;
}

/** Max camera displacement (metres) and roll (radians) at full trauma. */
export const SHAKE_MAX_OFFSET = 0.28;
export const SHAKE_MAX_ROLL = 0.035;
/** Trauma drained per second. */
export const SHAKE_DECAY = 1.9;

/** Trauma-style shake: amplitude is trauma squared, so small hits are subtle and big ones violent. */
export class ShakeEnvelope {
  trauma = 0;
  enabled = true;

  add(amount: number): void {
    if (!this.enabled || !(amount > 0)) return;
    this.trauma = clamp(this.trauma + amount, 0, 1);
  }

  update(dt: number): void {
    this.trauma = Math.max(0, this.trauma - SHAKE_DECAY * dt);
    if (!this.enabled) this.trauma = 0;
  }

  /** Writes the offset for time `t` (seconds) into `out` (no allocation). */
  sample(t: number, out: ShakeSample): ShakeSample {
    const a = this.enabled ? this.trauma * this.trauma : 0;
    out.x = a * SHAKE_MAX_OFFSET * Math.sin(t * 61.3 + 1.1) * Math.cos(t * 23.7) + 0;
    out.y = a * SHAKE_MAX_OFFSET * Math.sin(t * 53.9 + 4.2) * Math.cos(t * 17.1) + 0;
    out.roll = a * SHAKE_MAX_ROLL * Math.sin(t * 41.7 + 2.3) + 0;
    return out;
  }
}

/** Trauma for a collision by the sudden speed loss (m/s); 0 below a bump. */
export function shakeFromImpact(speedLoss: number): number {
  if (!(speedLoss > 5)) return 0;
  return clamp(0.25 + (speedLoss - 5) * 0.05, 0.25, 0.95);
}

/** Trauma for a landing blow by its damage value (melee AttackSpec.damage: 8..22). */
export function shakeFromPunch(damage: number): number {
  return clamp(0.08 + damage * 0.015, 0.1, 0.42);
}

/** Hit-stop length in ms for a blow, 0 for light ones: 40..80 ms for the strong ones. */
export function hitStopMs(damage: number): number {
  if (!(damage >= 11)) return 0;
  return clamp(20 + damage * 2.6, 40, 80);
}

/** Time-scale dip: the game runs at HIT_STOP_SCALE for a few frames. */
export const HIT_STOP_SCALE = 0.06;

export class HitStop {
  private remaining = 0;
  enabled = true;

  trigger(ms: number): void {
    if (!this.enabled || !(ms > 0)) return;
    this.remaining = Math.max(this.remaining, Math.min(80, ms) / 1000);
  }

  get active(): boolean {
    return this.remaining > 0;
  }

  /** Call once per frame with the real frame time; returns the multiplier for game time. */
  scale(rawDt: number): number {
    if (!this.enabled) {
      this.remaining = 0;
      return 1;
    }
    if (this.remaining <= 0) return 1;
    this.remaining = Math.max(0, this.remaining - rawDt);
    return HIT_STOP_SCALE;
  }
}
