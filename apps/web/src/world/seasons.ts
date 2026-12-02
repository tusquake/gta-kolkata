import type { RGB, SkyState } from './timeOfDay';

/** The six Bengali ritu are grouped here into the five seasons the game shows. */
export type Season = 'shorot' | 'borsha' | 'sheet' | 'grishmo' | 'boshonto';

export const SEASONS: Season[] = ['shorot', 'borsha', 'sheet', 'grishmo', 'boshonto'];

/** Parameters of the final colour-grade pass (see core/postfx.ts). */
export interface GradeParams {
  /** Multiplies the colour after tone mapping (warm/cool cast). */
  tint: RGB;
  saturation: number;
  contrast: number;
  /** Tint blended into the shadows. */
  shadow: RGB;
  /** 0..1 amount of haze colour mixed over the picture (dusty or misty look). */
  haze: number;
  hazeColor: RGB;
  vignette: number;
}

export interface WeatherTendency {
  clear: number;
  drizzle: number;
  monsoon: number;
}

export interface SeasonSettings {
  id: Season;
  bn: string;
  en: string;
  /** Multiplies the sun's intensity; sunTint is multiplied into its colour. */
  sunMul: number;
  sunTint: RGB;
  /** Scales the sun's elevation (below 1 = lower, golden light). */
  sunElevationScale: number;
  hemiMul: number;
  /** Fog colour blended towards `fogColor` by `fogMix` (during the day). */
  fogColor: RGB;
  fogMix: number;
  fogNearMul: number;
  fogFarMul: number;
  /** 0..1 extra fog in the early morning (sheet's mist). */
  morningFog: number;
  exposureMul: number;
  turbidityAdd: number;
  rayleighMul: number;
  /** Cloud layer: 0 = clear sky, 1 = overcast; colours are linear multipliers. */
  cloudCover: number;
  cloudBright: number;
  cloudShade: RGB;
  /** Weights used by the weather state machine to pick the next mode. */
  rain: WeatherTendency;
  /** Weather mode to start in when the season begins (null keeps the current one). */
  defaultWeather: 'clear' | 'drizzle' | 'monsoon' | null;
  /** Multiplies canopy colours (rain trees, banyans) and the ground. */
  foliageTint: RGB;
  groundTint: RGB;
  /** 0..1 amounts of seasonal flora and lights. */
  kash: number;
  shiuli: number;
  blossom: number;
  fairyLights: number;
  grade: GradeParams;
}

/** Baseline "Kolkata colour grade": warm, slightly hazy, amber shadows. */
export const DEFAULT_GRADE: GradeParams = {
  tint: [1.05, 1.0, 0.92],
  saturation: 1.1,
  contrast: 1.0,
  shadow: [1.08, 0.97, 0.86],
  haze: 0,
  hazeColor: [0.9, 0.78, 0.6],
  vignette: 0.6,
};

export const SEASON_SETTINGS: Record<Season, SeasonSettings> = {
  shorot: {
    id: 'shorot',
    bn: 'শরৎ',
    en: 'Autumn (Shorot)',
    sunMul: 1.05,
    sunTint: [1, 0.97, 0.9],
    sunElevationScale: 1,
    hemiMul: 1.12,
    fogColor: [0.5, 0.7, 0.94],
    fogMix: 0.8,
    fogNearMul: 1.15,
    fogFarMul: 1.3,
    morningFog: 0,
    exposureMul: 1.0,
    turbidityAdd: -3,
    rayleighMul: 2.4,
    cloudCover: 0.55,
    cloudBright: 1,
    cloudShade: [0.72, 0.8, 0.92],
    rain: { clear: 1, drizzle: 0.12, monsoon: 0.02 },
    defaultWeather: 'clear',
    foliageTint: [1, 1.05, 0.95],
    groundTint: [0.95, 1.06, 0.9],
    kash: 1,
    shiuli: 1,
    blossom: 0,
    fairyLights: 0,
    grade: {
      tint: [1.01, 1.0, 0.97],
      saturation: 1.22,
      contrast: 1.06,
      shadow: [1.0, 0.98, 0.94],
      haze: 0.03,
      hazeColor: [0.75, 0.85, 0.98],
      vignette: 0.5,
    },
  },
  borsha: {
    id: 'borsha',
    bn: 'বর্ষা',
    en: 'Monsoon (Borsha)',
    sunMul: 0.55,
    sunTint: [0.92, 0.96, 1],
    sunElevationScale: 1,
    hemiMul: 0.92,
    fogColor: [0.52, 0.57, 0.6],
    fogMix: 0.7,
    fogNearMul: 0.8,
    fogFarMul: 0.78,
    morningFog: 0,
    exposureMul: 0.97,
    turbidityAdd: 5,
    rayleighMul: 0.8,
    cloudCover: 0.97,
    cloudBright: 0.55,
    cloudShade: [0.42, 0.46, 0.5],
    rain: { clear: 0.15, drizzle: 1, monsoon: 1.3 },
    defaultWeather: 'drizzle',
    foliageTint: [0.78, 1.08, 0.78],
    groundTint: [0.78, 1.0, 0.72],
    kash: 0,
    shiuli: 0,
    blossom: 0,
    fairyLights: 0,
    grade: {
      tint: [0.96, 1.0, 1.03],
      saturation: 1.06,
      contrast: 1.08,
      shadow: [0.94, 1.0, 1.04],
      haze: 0.08,
      hazeColor: [0.55, 0.62, 0.66],
      vignette: 0.7,
    },
  },
  sheet: {
    id: 'sheet',
    bn: 'শীত',
    en: 'Winter (Sheet)',
    sunMul: 0.95,
    sunTint: [1, 0.84, 0.64],
    sunElevationScale: 0.8,
    hemiMul: 0.92,
    fogColor: [0.9, 0.83, 0.74],
    fogMix: 0.8,
    fogNearMul: 0.45,
    fogFarMul: 0.6,
    morningFog: 0.65,
    exposureMul: 1.0,
    turbidityAdd: 3,
    rayleighMul: 1.0,
    cloudCover: 0.15,
    cloudBright: 0.95,
    cloudShade: [0.88, 0.8, 0.72],
    rain: { clear: 1, drizzle: 0.03, monsoon: 0 },
    defaultWeather: 'clear',
    foliageTint: [1, 0.95, 0.82],
    groundTint: [1.05, 0.98, 0.86],
    kash: 0,
    shiuli: 0,
    blossom: 0,
    fairyLights: 1,
    grade: {
      tint: [1.07, 1.0, 0.9],
      saturation: 1.02,
      contrast: 1.05,
      shadow: [1.1, 0.96, 0.84],
      haze: 0.1,
      hazeColor: [0.92, 0.82, 0.68],
      vignette: 0.65,
    },
  },
  grishmo: {
    id: 'grishmo',
    bn: 'গ্রীষ্ম',
    en: 'Summer (Grishmo)',
    sunMul: 1.25,
    sunTint: [1, 0.9, 0.72],
    sunElevationScale: 1,
    hemiMul: 1.05,
    fogColor: [0.93, 0.72, 0.5],
    fogMix: 0.65,
    fogNearMul: 0.55,
    fogFarMul: 0.65,
    morningFog: 0,
    exposureMul: 1.1,
    turbidityAdd: 5,
    rayleighMul: 0.9,
    cloudCover: 0.08,
    cloudBright: 1,
    cloudShade: [0.95, 0.8, 0.62],
    rain: { clear: 1, drizzle: 0.05, monsoon: 0.08 },
    defaultWeather: 'clear',
    foliageTint: [1.1, 0.95, 0.7],
    groundTint: [1.15, 1.0, 0.78],
    kash: 0,
    shiuli: 0,
    blossom: 0,
    fairyLights: 0,
    grade: {
      tint: [1.1, 0.99, 0.86],
      saturation: 1.06,
      contrast: 1.12,
      shadow: [1.1, 0.95, 0.8],
      haze: 0.14,
      hazeColor: [0.95, 0.7, 0.45],
      vignette: 0.6,
    },
  },
  boshonto: {
    id: 'boshonto',
    bn: 'বসন্ত',
    en: 'Spring (Boshonto)',
    sunMul: 1.0,
    sunTint: [1, 0.97, 0.9],
    sunElevationScale: 1,
    hemiMul: 1.05,
    fogColor: [0.85, 0.9, 0.84],
    fogMix: 0.35,
    fogNearMul: 1.1,
    fogFarMul: 1.12,
    morningFog: 0.1,
    exposureMul: 1.0,
    turbidityAdd: -1,
    rayleighMul: 1.1,
    cloudCover: 0.3,
    cloudBright: 1,
    cloudShade: [0.8, 0.85, 0.9],
    rain: { clear: 1, drizzle: 0.15, monsoon: 0.03 },
    defaultWeather: 'clear',
    foliageTint: [0.96, 1.12, 0.84],
    groundTint: [0.95, 1.1, 0.85],
    kash: 0,
    shiuli: 0,
    blossom: 1,
    fairyLights: 0,
    grade: {
      tint: [1.03, 1.0, 0.95],
      saturation: 1.17,
      contrast: 1.04,
      shadow: [1.04, 0.98, 0.9],
      haze: 0.03,
      hazeColor: [0.9, 0.88, 0.8],
      vignette: 0.55,
    },
  },
};

export const seasonSettings = (s: Season | SeasonSettings): SeasonSettings =>
  typeof s === 'string' ? SEASON_SETTINGS[s] : s;

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const mixRGB = (a: RGB, b: RGB, t: number): RGB => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Early-morning bump, 1 around 07:00 and 0 outside 04:30..10:30. */
export function morningFactor(hour: number): number {
  return Math.exp(-(((hour - 7) / 1.8) ** 2));
}

/**
 * Pure: applies a season on top of a (dry) time-of-day sky state and returns a new state.
 * Night colours are barely touched (the tweaks fade in with the sun's elevation).
 */
export function applySeason(state: SkyState, season: Season | SeasonSettings): SkyState {
  const s = seasonSettings(season);
  const day = smooth(-0.12, 0.2, state.elevation);
  const morning = s.morningFog * morningFactor(state.hour) * day;

  let sunDir = state.sunDir;
  let elevation = state.elevation;
  if (state.elevation > 0 && s.sunElevationScale !== 1) {
    const y = state.sunDir[1] * s.sunElevationScale;
    const hl = Math.hypot(state.sunDir[0], state.sunDir[2]) || 1;
    const k = Math.sqrt(Math.max(0, 1 - y * y)) / hl;
    sunDir = [state.sunDir[0] * k, y, state.sunDir[2] * k];
    elevation = y;
  }

  return {
    ...state,
    sunDir,
    elevation,
    sunColor: mixRGB(
      state.sunColor,
      [
        state.sunColor[0] * s.sunTint[0],
        state.sunColor[1] * s.sunTint[1],
        state.sunColor[2] * s.sunTint[2],
      ],
      day,
    ),
    sunIntensity: state.sunIntensity * mix(1, s.sunMul, day),
    hemiIntensity: state.hemiIntensity * mix(1, s.hemiMul, day),
    fogColor: mixRGB(state.fogColor, s.fogColor, s.fogMix * day),
    fogNear: state.fogNear * mix(1, s.fogNearMul, day) * (1 - 0.7 * morning),
    fogFar: state.fogFar * mix(1, s.fogFarMul, day) * (1 - 0.6 * morning),
    exposure: state.exposure * mix(1, s.exposureMul, day),
    turbidity: Math.max(1, state.turbidity + s.turbidityAdd * day),
    rayleigh: state.rayleigh * mix(1, s.rayleighMul, day),
  };
}

/** Linear blend between two season settings (used for smooth season changes). */
export function lerpSeason(a: SeasonSettings, b: SeasonSettings, t: number): SeasonSettings {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const lerp = (x: unknown, y: unknown): unknown => {
    if (typeof x === 'number' && typeof y === 'number') return mix(x, y, t);
    if (Array.isArray(x) && Array.isArray(y)) return x.map((v, i) => lerp(v, y[i]));
    if (x && y && typeof x === 'object' && typeof y === 'object') {
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(y)) {
        out[k] = lerp((x as Record<string, unknown>)[k], (y as Record<string, unknown>)[k]);
      }
      return out;
    }
    return t < 0.5 ? x : y;
  };
  return lerp(a, b) as SeasonSettings;
}

/** The grade the post-processing pass reads every frame (World writes it; no wiring needed). */
export const activeGrade: GradeParams = {
  ...DEFAULT_GRADE,
  tint: [...DEFAULT_GRADE.tint],
  shadow: [...DEFAULT_GRADE.shadow],
  hazeColor: [...DEFAULT_GRADE.hazeColor],
};

export function setActiveGrade(g: GradeParams): void {
  activeGrade.tint = [...g.tint];
  activeGrade.saturation = g.saturation;
  activeGrade.contrast = g.contrast;
  activeGrade.shadow = [...g.shadow];
  activeGrade.haze = g.haze;
  activeGrade.hazeColor = [...g.hazeColor];
  activeGrade.vignette = g.vignette;
}
