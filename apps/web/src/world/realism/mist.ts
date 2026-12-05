/** W03: morning mist that hugs the Hooghly and the Maidan and burns off by 09:00. */
import { RIVER_HALF_WIDTH } from '../constants';
import type { RGB, SkyState } from '../timeOfDay';

const smooth = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** Time envelope 0..1: builds from 04:30, full 05:30-07:00, gone by 09:00. */
export function mistByHour(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  if (h < 4.5 || h >= 9) return 0;
  if (h < 5.5) return smooth(h - 4.5);
  if (h <= 7) return 1;
  return 1 - smooth((h - 7) / 2);
}

const MAIDAN = { minX: 150, maxX: 270, minZ: 40, maxZ: 160 };
const MAIDAN_FEATHER = 60;

/** Spatial weight 0..1: full over the river and its banks, over the Maidan, fading with distance. */
export function mistZone(x: number, z: number): number {
  const river = 1 - smooth((Math.abs(x) - RIVER_HALF_WIDTH - 10) / 70);
  const dx = Math.max(MAIDAN.minX - x, 0, x - MAIDAN.maxX);
  const dz = Math.max(MAIDAN.minZ - z, 0, z - MAIDAN.maxZ);
  const maidan = 1 - smooth(Math.hypot(dx, dz) / MAIDAN_FEATHER);
  return Math.max(river, maidan);
}

/** Mist strength 0..1 at a place and hour. Heavy rain washes it away. */
export function mistIntensity(hour: number, x: number, z: number, rain = 0): number {
  return mistByHour(hour) * mistZone(x, z) * (1 - Math.min(1, rain * 1.4));
}

const MILK: RGB = [0.86, 0.87, 0.86];

/** Sky state with the mist laid on: shorter view and a milky fog colour. Identity at 0. */
export function applyMist(s: SkyState, mist: number): SkyState {
  if (mist <= 0.01) return s;
  const k = 0.6 * mist;
  return {
    ...s,
    fogNear: s.fogNear * (1 - 0.85 * mist),
    fogFar: s.fogFar * (1 - 0.6 * mist),
    fogColor: [
      s.fogColor[0] + (MILK[0] - s.fogColor[0]) * k,
      s.fogColor[1] + (MILK[1] - s.fogColor[1]) * k,
      s.fogColor[2] + (MILK[2] - s.fogColor[2]) * k,
    ],
  };
}
