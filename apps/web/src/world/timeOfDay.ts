/** Pure day/night maths: hour -> sun direction and a full set of lighting/sky parameters. */
export type RGB = [number, number, number];

export interface SkyState {
  hour: number;
  /** Unit vector pointing from the world towards the sun. */
  sunDir: [number, number, number];
  /** sunDir.y: +1 noon, 0 horizon, negative at night. */
  elevation: number;
  sunColor: RGB;
  sunIntensity: number;
  moonIntensity: number;
  hemiIntensity: number;
  hemiSky: RGB;
  hemiGround: RGB;
  fogColor: RGB;
  fogNear: number;
  fogFar: number;
  exposure: number;
  /** 0..1 star visibility. */
  starAlpha: number;
  turbidity: number;
  rayleigh: number;
}

const hex = (h: number): RGB => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];

interface Key {
  e: number;
  fog: RGB;
  sun: RGB;
  sunInt: number;
  moonInt: number;
  hemi: number;
  hemiSky: RGB;
  hemiGround: RGB;
  exposure: number;
  star: number;
  turbidity: number;
  rayleigh: number;
  fogFar: number;
}

/** Keyframes by sun elevation (ascending). Warm, humid haze around sunrise/sunset. */
const KEYS: Key[] = [
  {
    e: -0.3,
    fog: hex(0x0b1224),
    sun: hex(0xffffff),
    sunInt: 0.0,
    moonInt: 0.35,
    hemi: 0.2,
    hemiSky: hex(0x1a2a55),
    hemiGround: hex(0x0a0c14),
    exposure: 1.0,
    star: 1,
    turbidity: 2,
    rayleigh: 0.3,
    fogFar: 150,
  },
  {
    e: -0.08,
    fog: hex(0x2b2a4a),
    sun: hex(0xff7a3a),
    sunInt: 0.0,
    moonInt: 0.25,
    hemi: 0.3,
    hemiSky: hex(0x3a3a6a),
    hemiGround: hex(0x1a1418),
    exposure: 0.9,
    star: 0.6,
    turbidity: 6,
    rayleigh: 0.6,
    fogFar: 170,
  },
  {
    e: 0.0,
    fog: hex(0xf08a5a),
    sun: hex(0xff8a4a),
    sunInt: 0.4,
    moonInt: 0.1,
    hemi: 0.5,
    hemiSky: hex(0xf0a070),
    hemiGround: hex(0x3a2a22),
    exposure: 0.6,
    star: 0.15,
    turbidity: 12,
    rayleigh: 1.2,
    fogFar: 190,
  },
  {
    e: 0.15,
    fog: hex(0xf0b98a),
    sun: hex(0xffc890),
    sunInt: 1.6,
    moonInt: 0,
    hemi: 0.8,
    hemiSky: hex(0xf2d2a8),
    hemiGround: hex(0x4a3b2a),
    exposure: 0.55,
    star: 0,
    turbidity: 10,
    rayleigh: 1.6,
    fogFar: 230,
  },
  {
    e: 0.45,
    fog: hex(0xcfd8dc),
    sun: hex(0xffecd0),
    sunInt: 1.87,
    moonInt: 0,
    hemi: 1.0,
    hemiSky: hex(0xcfe0f0),
    hemiGround: hex(0x5a4a3a),
    exposure: 0.5,
    star: 0,
    turbidity: 7,
    rayleigh: 2,
    fogFar: 290,
  },
  {
    e: 1.0,
    fog: hex(0xc4d4e0),
    sun: hex(0xfff4e0),
    sunInt: 2.16,
    moonInt: 0,
    hemi: 1.1,
    hemiSky: hex(0xcfe0f0),
    hemiGround: hex(0x5a4a3a),
    exposure: 0.5,
    star: 0,
    turbidity: 6,
    rayleigh: 2,
    fogFar: 320,
  },
];

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const mixRGB = (a: RGB, b: RGB, t: number): RGB => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];

/** Sun direction for an hour in [0, 24): rises in the east (+x) at 06:00, sets west at 18:00. */
export function sunDirection(hour: number): [number, number, number] {
  const theta = ((hour - 6) / 12) * Math.PI;
  const x = Math.cos(theta);
  const y = Math.sin(theta);
  const z = 0.35; // slight southward tilt so shadows aren't perfectly axis-aligned
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
}

export function computeSkyState(hour: number): SkyState {
  const sunDir = sunDirection(hour);
  const e = sunDir[1];

  let lo = KEYS[0]!;
  let hi = KEYS[KEYS.length - 1]!;
  for (let i = 0; i < KEYS.length - 1; i++) {
    if (e >= KEYS[i]!.e && e <= KEYS[i + 1]!.e) {
      lo = KEYS[i]!;
      hi = KEYS[i + 1]!;
      break;
    }
  }
  const t = lo === hi ? 0 : Math.min(1, Math.max(0, (e - lo.e) / (hi.e - lo.e)));
  const fogFar = mix(lo.fogFar, hi.fogFar, t);

  return {
    hour,
    sunDir,
    elevation: e,
    sunColor: mixRGB(lo.sun, hi.sun, t),
    sunIntensity: mix(lo.sunInt, hi.sunInt, t),
    moonIntensity: mix(lo.moonInt, hi.moonInt, t),
    hemiIntensity: mix(lo.hemi, hi.hemi, t),
    hemiSky: mixRGB(lo.hemiSky, hi.hemiSky, t),
    hemiGround: mixRGB(lo.hemiGround, hi.hemiGround, t),
    fogColor: mixRGB(lo.fog, hi.fog, t),
    fogNear: fogFar * 0.28,
    fogFar,
    exposure: mix(lo.exposure, hi.exposure, t),
    starAlpha: mix(lo.star, hi.star, t),
    turbidity: mix(lo.turbidity, hi.turbidity, t),
    rayleigh: mix(lo.rayleigh, hi.rayleigh, t),
  };
}

/** 0 in daylight, 1 at night, smooth through dusk/dawn (drives lamps, neon, crickets). */
export function nightFactor(elevation: number): number {
  const t = Math.min(1, Math.max(0, (0.12 - elevation) / 0.2));
  return t * t * (3 - 2 * t);
}

/** Game clock. Defaults to a 12-minute day, starting in the hazy golden hour. */
export class DayClock {
  constructor(
    public hour = 17.2,
    public hoursPerSecond = 1 / 30,
  ) {}

  advance(dt: number, multiplier = 1): void {
    this.set(this.hour + dt * this.hoursPerSecond * multiplier);
  }

  set(hour: number): void {
    this.hour = ((hour % 24) + 24) % 24;
  }
}

export function formatHour(hour: number): string {
  const h = Math.floor(hour) % 24;
  const m = Math.floor((hour - Math.floor(hour)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
