/** Chaos meter: rises when you cause mayhem, cools down when you behave. 0..100. */
export const CHASE_START = 60;
export const CHASE_END = 20;

export class ChaosMeter {
  value = 0;
  /** Seconds since the last chaotic event (cool-down only starts after a calm spell). */
  private calm = 0;

  add(amount: number): void {
    this.value = Math.min(100, Math.max(0, this.value + amount));
    if (amount > 0) this.calm = 0;
  }

  reset(): void {
    this.value = 0;
    this.calm = 0;
  }

  update(dt: number): void {
    this.calm += dt;
    if (this.calm > 4) this.value = Math.max(0, this.value - 2 * dt);
  }

  get shouldStartChase(): boolean {
    return this.value >= CHASE_START;
  }

  get shouldEndChase(): boolean {
    return this.value <= CHASE_END;
  }
}
