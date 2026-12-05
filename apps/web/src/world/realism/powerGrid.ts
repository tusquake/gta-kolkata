/** W06: street-light flicker and short power cuts in storms. */

/** Rain above which the grid suffers. */
export const STORM_RAIN = 0.6;
export const OUTAGE_MIN = 5;
export const OUTAGE_MAX = 15;
/** Minimum quiet time after power returns before the next cut can start. */
export const OUTAGE_COOLDOWN = 45;

export interface PowerContext {
  rain: number;
  /** Calm mode: flicker only, no blackouts. */
  calm?: boolean;
}

/**
 * Pure grid model. `level` (0..1) is the brightness multiplier for lamps and shop lights.
 * Flickers are brief dips; an outage is a 5-15 s blackout, after which `takeReturn()` yields a
 * single true so the audio can play the light-return hum.
 */
export class PowerGrid {
  /** 0..1 brightness multiplier this frame. */
  level = 1;
  /** True during a blackout. */
  out = false;
  outages = 0;
  private outLeft = 0;
  private cooldown: number;
  private flickerLeft = 0;
  private nextFlicker: number;
  private flickerClock = 0;
  private returned = false;

  constructor(private readonly rng: () => number = Math.random) {
    this.cooldown = 20 + this.rng() * 30;
    this.nextFlicker = 3 + this.rng() * 6;
  }

  update(dt: number, ctx: PowerContext): void {
    const storm = Math.min(1, Math.max(0, (ctx.rain - STORM_RAIN) / (1 - STORM_RAIN)));
    this.cooldown = Math.max(0, this.cooldown - dt);

    if (this.out) {
      this.outLeft -= dt;
      if (this.outLeft <= 0) {
        this.out = false;
        this.returned = true;
        this.cooldown = OUTAGE_COOLDOWN + this.rng() * 30;
        this.flickerLeft = 0.6; // the lights stutter back on
        this.flickerClock = 0;
      }
    } else if (storm > 0) {
      // Blackouts: roughly one per 100 s at the height of a storm, never in calm mode.
      if (!ctx.calm && this.cooldown <= 0 && this.rng() < (storm * dt) / 100) {
        this.out = true;
        this.outLeft = OUTAGE_MIN + this.rng() * (OUTAGE_MAX - OUTAGE_MIN);
        this.outages++;
      }
      this.nextFlicker -= dt;
      if (this.nextFlicker <= 0 && this.flickerLeft <= 0) {
        this.flickerLeft = 0.15 + this.rng() * 0.35;
        this.flickerClock = 0;
        this.nextFlicker = ((4 + this.rng() * 8) / (0.4 + storm)) * (ctx.calm ? 2 : 1);
      }
    }

    if (this.out) this.level = 0;
    else if (this.flickerLeft > 0) {
      this.flickerLeft -= dt;
      this.flickerClock += dt;
      // Fast stuttering between dim and bright.
      const s = Math.sin(this.flickerClock * 55) * Math.sin(this.flickerClock * 23 + 1);
      this.level = this.flickerLeft <= 0 ? 1 : s > 0.1 ? 1 : 0.25 + 0.2 * (ctx.calm ? 2 : 0);
    } else this.level = 1;
  }

  /** True once after each blackout ends (play the light-return hum). */
  takeReturn(): boolean {
    const r = this.returned;
    this.returned = false;
    return r;
  }
}
