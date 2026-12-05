/** W02: lightning strikes during heavy rain; thunder arrives later by the strike's distance. */
import type { RGB, SkyState } from '../timeOfDay';

export const SPEED_OF_SOUND = 343;
/** Rain intensity above which storms strike. */
export const STORM_RAIN = 0.7;

export interface LightningContext {
  rain: number;
  /** Calm mode: fewer, softer strikes. */
  calm?: boolean;
  /** At a place of worship: never louder than half, flashes toned down. */
  sacred?: boolean;
}

export interface Thunder {
  /** 0..1 loudness, already reduced by distance, calm and sacred rules. */
  gain: number;
  /** Strike distance in metres. */
  distance: number;
}

interface Pending extends Thunder {
  delay: number;
}

/** Flash envelope: a sharp double pulse. t in seconds since the strike; returns 0..1. */
export function flashShape(t: number): number {
  if (t < 0 || t > 0.55) return 0;
  if (t < 0.08) return 1 - (t / 0.08) * 0.35; // main stroke
  if (t < 0.16) return 0.25; // dark gap
  if (t < 0.22) return 0.95; // return stroke
  return Math.max(0, 0.95 * (1 - (t - 0.22) / 0.33)) ** 2;
}

/** Thunder loudness: falls with distance; calm halves it; sacred caps it at 0.5. */
export function thunderGain(distance: number, calm: boolean, sacred: boolean): number {
  let g = Math.min(1, 1.6 / (1 + distance / 500));
  if (calm) g *= 0.5;
  if (sacred) g = Math.min(g * 0.6, 0.5);
  return g;
}

/**
 * Pure strike scheduler. Call `update(dt, ctx)` every frame; read `flash` (0..1) for the sky and
 * collect delayed thunder with `takeThunder()`.
 */
export class LightningScheduler {
  /** Current flash brightness 0..1 (already scaled by calm/sacred). */
  flash = 0;
  private timer: number;
  private flashClock = Infinity;
  private flashScale = 1;
  private readonly pending: Pending[] = [];
  private ready: Thunder | null = null;
  strikes = 0;

  constructor(private readonly rng: () => number = Math.random) {
    this.timer = 6 + this.rng() * 10;
  }

  /** Seconds between strikes: shorter the harder it rains, longer in calm mode. */
  interval(rain: number, calm: boolean): number {
    const intensity = Math.min(1, Math.max(0, (rain - STORM_RAIN) / (1 - STORM_RAIN)));
    const base = 28 - 16 * intensity; // 28 s at the edge of a storm, 12 s at its height
    const jitter = 0.5 + this.rng();
    return base * jitter * (calm ? 2.2 : 1);
  }

  update(dt: number, ctx: LightningContext): void {
    const calm = !!ctx.calm;
    const sacred = !!ctx.sacred;
    if (ctx.rain >= STORM_RAIN) {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.strike(calm, sacred);
        this.timer = this.interval(ctx.rain, calm);
      }
    } else if (this.timer < 4) {
      this.timer = 4 + this.rng() * 8; // a fresh storm does not strike instantly
    }
    this.flashClock += dt;
    this.flash = flashShape(this.flashClock) * this.flashScale;
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const p = this.pending[i]!;
      p.delay -= dt;
      if (p.delay <= 0) {
        this.pending.splice(i, 1);
        this.ready = { gain: p.gain, distance: p.distance };
      }
    }
  }

  /** Forces a strike now (debug / tests). */
  strike(calm = false, sacred = false): void {
    // Calm mode keeps strikes further away so the bang is softer.
    const lo = calm ? 1200 : 250;
    const distance = lo + this.rng() * (calm ? 3600 : 3800);
    const near = 1 - Math.min(1, distance / 2500);
    this.flashClock = 0;
    this.flashScale = (0.45 + 0.55 * near) * (calm ? 0.4 : 1) * (sacred ? 0.7 : 1);
    this.strikes++;
    this.pending.push({
      delay: distance / SPEED_OF_SOUND,
      distance,
      gain: thunderGain(distance, calm, sacred),
    });
  }

  /** Thunder whose delay has elapsed since the last call, or null. One per call. */
  takeThunder(): Thunder | null {
    const t = this.ready;
    this.ready = null;
    return t;
  }

  /** Thunder still travelling. */
  get inFlight(): number {
    return this.pending.length;
  }
}

const FLASH_TINT: RGB = [0.85, 0.9, 1];

/** Sky state brightened by a flash (ambient and fog/sky colour). Returns the input when 0. */
export function applyLightning(s: SkyState, flash: number): SkyState {
  if (flash <= 0.01) return s;
  const mix = (a: number, b: number) => a + (b - a) * Math.min(1, flash * 0.75);
  return {
    ...s,
    hemiIntensity: s.hemiIntensity + 2.2 * flash,
    fogColor: [
      mix(s.fogColor[0], FLASH_TINT[0]),
      mix(s.fogColor[1], FLASH_TINT[1]),
      mix(s.fogColor[2], FLASH_TINT[2]),
    ],
    exposure: s.exposure * (1 + 0.25 * flash),
  };
}
