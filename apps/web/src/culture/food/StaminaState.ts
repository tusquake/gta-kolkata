export type Activity = 'idle' | 'walking' | 'running' | 'sprinting' | 'driving' | 'drivingHard';

/** Stamina points drained (negative = recovered) per second for each activity. */
export const STAMINA_RATES: Record<Activity, number> = {
  idle: -3,
  walking: -1,
  running: 2,
  sprinting: 6,
  driving: -0.5,
  drivingHard: 1.5,
};

/** Player stamina 0..max. Exhaustion starts at 0 and lasts until it recovers past the threshold. */
export class StaminaState {
  readonly max: number;
  value: number;
  private exhausted = false;
  /** Fraction of max that must be recovered before sprinting is allowed again. */
  static readonly RECOVER_FRACTION = 0.2;

  constructor(initial = 100, max = 100) {
    this.max = max;
    this.value = Math.min(max, Math.max(0, initial));
  }

  get fraction(): number {
    return this.value / this.max;
  }

  get isExhausted(): boolean {
    return this.exhausted;
  }

  /** True when the player may sprint right now. */
  canSprint(): boolean {
    return !this.exhausted && this.value > 0;
  }

  /** Speed factor for sprinting: 1 when fresh, slows to 0.6 when nearly empty. */
  speedFactor(): number {
    return this.exhausted ? 0.6 : 0.6 + 0.4 * Math.min(1, this.fraction / 0.3);
  }

  drain(amount: number): void {
    if (amount > 0) this.set(this.value - amount);
  }

  restore(amount: number): void {
    if (amount > 0) this.set(this.value + amount);
  }

  /** Applies the rate of `activity` for `dt` seconds. */
  update(dt: number, activity: Activity): void {
    if (!(dt > 0)) return;
    this.set(this.value - STAMINA_RATES[activity] * dt);
  }

  set(v: number): void {
    this.value = Math.min(this.max, Math.max(0, Number.isFinite(v) ? v : 0));
    if (this.value <= 0) this.exhausted = true;
    else if (this.exhausted && this.fraction >= StaminaState.RECOVER_FRACTION)
      this.exhausted = false;
  }
}
