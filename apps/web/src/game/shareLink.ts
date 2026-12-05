/**
 * Share links: `https://host/#at=x,z&t=18.5&w=clear` carries a spot on the map, the time of day and
 * the weather. Nothing personal is ever included. Parsing is strict: unknown keys, malformed
 * values and over-long hashes are ignored; coordinates are clamped to the map.
 */

export type ShareWeather = 'clear' | 'drizzle' | 'monsoon';
const WEATHERS: readonly ShareWeather[] = ['clear', 'drizzle', 'monsoon'];

/** The playable map is roughly +-430 m in each direction. */
export const MAP_LIMIT = 430;
const MAX_HASH_LENGTH = 120;
const NUM = /^-?\d{1,4}(\.\d{1,3})?$/;

export interface SharedSpot {
  x?: number;
  z?: number;
  hour?: number;
  weather?: ShareWeather;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

function num(s: string): number | null {
  if (!NUM.test(s)) return null;
  const v = Number(s);
  return Number.isFinite(v) ? v : null;
}

/** `#at=x,z&t=h&w=mode` for the given spot (values are clamped and rounded). */
export function buildShareHash(spot: {
  x: number;
  z: number;
  hour: number;
  weather: ShareWeather;
}): string {
  const x = round1(clamp(Number.isFinite(spot.x) ? spot.x : 0, -MAP_LIMIT, MAP_LIMIT));
  const z = round1(clamp(Number.isFinite(spot.z) ? spot.z : 0, -MAP_LIMIT, MAP_LIMIT));
  const h = Number.isFinite(spot.hour) ? ((spot.hour % 24) + 24) % 24 : 12;
  const w = WEATHERS.includes(spot.weather) ? spot.weather : 'clear';
  return `#at=${x},${z}&t=${round1(h)}&w=${w}`;
}

/** Full link for the current page origin and path (the hash replaces any previous one). */
export function buildShareUrl(
  base: string,
  spot: { x: number; z: number; hour: number; weather: ShareWeather },
): string {
  return base.split('#')[0]! + buildShareHash(spot);
}

/**
 * Parses a location hash. Returns null when nothing usable is in it. A position needs both x and
 * z; time and weather are independent. The first occurrence of a key wins.
 */
export function parseShareHash(hash: string): SharedSpot | null {
  if (typeof hash !== 'string' || hash.length === 0 || hash.length > MAX_HASH_LENGTH) return null;
  const body = hash.startsWith('#') ? hash.slice(1) : hash;
  const seen = new Set<string>();
  const out: SharedSpot = {};
  for (const part of body.split('&')) {
    const eq = part.indexOf('=');
    if (eq < 1) continue;
    const key = part.slice(0, eq);
    const val = part.slice(eq + 1);
    if (key !== 'at' && key !== 't' && key !== 'w') continue;
    if (seen.has(key)) continue;
    seen.add(key);
    if (key === 'at') {
      const bits = val.split(',');
      if (bits.length !== 2) continue;
      const x = num(bits[0]!);
      const z = num(bits[1]!);
      if (x === null || z === null) continue;
      out.x = clamp(x, -MAP_LIMIT, MAP_LIMIT);
      out.z = clamp(z, -MAP_LIMIT, MAP_LIMIT);
    } else if (key === 't') {
      const t = num(val);
      if (t === null) continue;
      out.hour = clamp(t, 0, 23.99);
    } else if ((WEATHERS as readonly string[]).includes(val)) {
      out.weather = val as ShareWeather;
    }
  }
  return out.x === undefined && out.hour === undefined && out.weather === undefined ? null : out;
}
