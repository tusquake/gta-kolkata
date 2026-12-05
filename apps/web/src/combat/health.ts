/** Player health: 0..max, slow regeneration after a calm spell. Cartoon rules: no blood, just "wasted". */
export interface HealthOptions {
  max?: number;
  /** Seconds without taking damage before regeneration starts. */
  regenDelay?: number;
  /** Hit points regenerated per second once it has started. */
  regenRate?: number;
}

export class Health {
  max: number;
  value: number;
  /** Cheat flag: take no damage. */
  godMode = false;
  private sinceHit = Infinity;
  private readonly regenDelay: number;
  private readonly regenRate: number;

  constructor(opts: HealthOptions = {}) {
    this.max = opts.max ?? 100;
    this.value = this.max;
    this.regenDelay = opts.regenDelay ?? 8;
    this.regenRate = opts.regenRate ?? 1.5;
  }

  get fraction(): number {
    return this.value / this.max;
  }

  get dead(): boolean {
    return this.value <= 0;
  }

  /** True while still in the "recently hurt" window (no regeneration yet). */
  get inCombat(): boolean {
    return this.sinceHit < this.regenDelay;
  }

  /** Applies damage; returns what was actually taken (0 in god mode or when already down). */
  damage(n: number): number {
    if (!(n > 0) || this.godMode || this.dead) return 0;
    const taken = Math.min(this.value, n);
    this.value -= taken;
    this.sinceHit = 0;
    return taken;
  }

  /** Restores health (clamped to max); returns the amount restored. No effect on a dead player. */
  heal(n: number): number {
    if (!(n > 0) || this.dead) return 0;
    const got = Math.min(this.max - this.value, n);
    this.value += got;
    return got;
  }

  update(dt: number): void {
    if (!(dt > 0) || this.dead) return;
    this.sinceHit += dt;
    if (this.sinceHit >= this.regenDelay) this.heal(this.regenRate * dt);
  }

  /** Back to full health (respawn). */
  reset(): void {
    this.value = this.max;
    this.sinceHit = Infinity;
  }
}
