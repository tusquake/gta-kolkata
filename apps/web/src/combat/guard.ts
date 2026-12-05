/**
 * Block and dodge (pure). Hold Semicolon to block: incoming damage is cut by 70% and each
 * absorbed hit costs stamina; holding also drains stamina, and when it runs dry the guard breaks
 * until you recover a little. Tap Quote to dodge-roll: a short invulnerable sidestep that costs
 * stamina and has a cooldown.
 */
export const BLOCK_REDUCTION = 0.7;
export const BLOCK_DRAIN_PER_SECOND = 5;
export const BLOCK_HIT_COST = 4;
/** Stamina needed to raise the guard again after it broke. */
export const BLOCK_RECOVER_AT = 12;
export const BLOCK_MIN_START = 3;
export const DODGE_COST = 10;
export const DODGE_SECONDS = 0.34;
export const DODGE_COOLDOWN = 0.9;
export const DODGE_SPEED = 12;

export type HitOutcome = 'hit' | 'blocked' | 'dodged';

export interface HitResult {
  outcome: HitOutcome;
  /** Damage that gets through. */
  damage: number;
  /** Stamina the block cost. */
  staminaCost: number;
}

export class GuardState {
  private blockingNow = false;
  private broken = false;
  private dodgeT = 0;
  private cooldown = 0;

  get blocking(): boolean {
    return this.blockingNow;
  }

  get dodging(): boolean {
    return this.dodgeT > 0;
  }

  /** 0..1 progress of the roll in progress, 0 when not rolling. */
  get dodgeProgress(): number {
    return this.dodgeT > 0 ? 1 - this.dodgeT / DODGE_SECONDS : 0;
  }

  get cooldownLeft(): number {
    return this.cooldown;
  }

  /** True when the guard broke and needs stamina to come back. */
  get guardBroken(): boolean {
    return this.broken;
  }

  /** Attacking is not possible while guarding or rolling. */
  get canAttack(): boolean {
    return !this.blockingNow && !this.dodging;
  }

  /**
   * Advances time. `wantBlock`: the block key is held. `stamina`: points available.
   * Returns the stamina to drain this frame.
   */
  update(dt: number, wantBlock: boolean, stamina: number): number {
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.dodgeT > 0) this.dodgeT = Math.max(0, this.dodgeT - dt);
    if (this.broken && stamina >= BLOCK_RECOVER_AT) this.broken = false;
    if (!wantBlock || this.dodging) {
      this.blockingNow = false;
      return 0;
    }
    if (!this.blockingNow) {
      if (this.broken || stamina < BLOCK_MIN_START) return 0;
      this.blockingNow = true;
    }
    if (stamina <= 0.5) {
      this.blockingNow = false;
      this.broken = true;
      return 0;
    }
    return Math.min(stamina, BLOCK_DRAIN_PER_SECOND * dt);
  }

  /** Tap to roll. Returns false on cooldown, too tired, or already rolling. */
  tryDodge(stamina: number): boolean {
    if (this.dodging || this.cooldown > 0 || stamina < DODGE_COST) return false;
    this.dodgeT = DODGE_SECONDS;
    this.cooldown = DODGE_COOLDOWN + DODGE_SECONDS;
    this.blockingNow = false;
    return true;
  }

  /** A blow of `damage` arrives; the outcome depends on the stance. */
  incoming(damage: number): HitResult {
    if (this.dodging) return { outcome: 'dodged', damage: 0, staminaCost: 0 };
    if (this.blockingNow)
      return {
        outcome: 'blocked',
        damage: Math.round(damage * (1 - BLOCK_REDUCTION) * 10) / 10,
        staminaCost: BLOCK_HIT_COST,
      };
    return { outcome: 'hit', damage, staminaCost: 0 };
  }

  reset(): void {
    this.blockingNow = false;
    this.broken = false;
    this.dodgeT = 0;
    this.cooldown = 0;
  }
}
