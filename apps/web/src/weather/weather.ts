import type { RGB, SkyState } from '../world/timeOfDay';

export type WeatherMode = 'clear' | 'drizzle' | 'monsoon';

const TARGET: Record<WeatherMode, number> = { clear: 0, drizzle: 0.35, monsoon: 1 };
const NEXT: Record<WeatherMode, WeatherMode[]> = {
  clear: ['clear', 'drizzle', 'monsoon'],
  drizzle: ['clear', 'monsoon', 'drizzle'],
  monsoon: ['drizzle', 'clear'],
};

export type WeatherTendency = Record<WeatherMode, number>;
const NEUTRAL: WeatherTendency = { clear: 1, drizzle: 1, monsoon: 1 };

/** Monsoon weather state machine. `rain` eases towards the mode's target intensity (0..1). */
export class Weather {
  mode: WeatherMode;
  rain = 0;
  /** Seconds until the next automatic change (when `auto` is on). */
  private timer: number;
  /** Relative odds of each mode when the weather changes by itself (set by the season). */
  tendency: WeatherTendency = { ...NEUTRAL };

  constructor(
    mode: WeatherMode = 'clear',
    public auto = true,
    private readonly rng: () => number = Math.random,
  ) {
    this.mode = mode;
    this.rain = TARGET[mode];
    this.timer = 90 + this.rng() * 120;
  }

  setMode(m: WeatherMode): void {
    this.mode = m;
    this.timer = 120 + this.rng() * 120;
  }

  /** Sets the odds used by the automatic weather (borsha: rainy, other seasons mostly clear). */
  setTendency(t: Partial<WeatherTendency>): void {
    this.tendency = { ...NEUTRAL, ...t };
  }

  /** Picks the next mode among the allowed transitions, weighted by the tendency. */
  private pickNext(): WeatherMode {
    const options = NEXT[this.mode];
    const w = options.map((o) => Math.max(0, this.tendency[o]));
    const total = w.reduce((a, b) => a + b, 0);
    if (total <= 0) return options[0]!;
    let r = this.rng() * total;
    for (let i = 0; i < options.length; i++) {
      r -= w[i]!;
      if (r < 0) return options[i]!;
    }
    return options[options.length - 1]!;
  }

  /** Cycles clear -> drizzle -> monsoon (manual key). */
  cycle(): WeatherMode {
    const order: WeatherMode[] = ['clear', 'drizzle', 'monsoon'];
    this.setMode(order[(order.indexOf(this.mode) + 1) % order.length]!);
    return this.mode;
  }

  update(dt: number): void {
    if (this.auto) {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.setMode(this.pickNext());
      }
    }
    const target = TARGET[this.mode];
    const rate = 0.12 * dt;
    this.rain += Math.max(-rate, Math.min(rate, target - this.rain));
  }
}

const GREY: RGB = [0.42, 0.45, 0.48];
const mixRGB = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** Returns a copy of the sky state darkened and thickened by rain (overcast, shorter view). */
export function applyWeather(s: SkyState, rain: number): SkyState {
  if (rain <= 0.001) return s;
  const night = s.elevation < 0 ? 0.5 : 1; // keep night colours from turning grey-bright
  return {
    ...s,
    sunIntensity: s.sunIntensity * (1 - 0.7 * rain),
    moonIntensity: s.moonIntensity * (1 - 0.5 * rain),
    hemiIntensity: s.hemiIntensity * (1 - 0.25 * rain),
    fogColor: mixRGB(s.fogColor, [GREY[0] * night, GREY[1] * night, GREY[2] * night], 0.55 * rain),
    fogNear: s.fogNear * (1 - 0.6 * rain),
    fogFar: s.fogFar * (1 - 0.5 * rain),
    turbidity: s.turbidity + 8 * rain,
    exposure: s.exposure * (1 - 0.1 * rain),
    starAlpha: s.starAlpha * (1 - rain),
  };
}
