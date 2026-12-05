/**
 * P01 Daily routines (pure). Where people want to be depends on the hour: station and office in
 * the morning commute, tea stalls and markets at midday, sweet shops and addas in the evening,
 * and at night fewer people are out and those who are head home (away from the hotspots).
 */

export type HotspotKind = 'station' | 'office' | 'tea' | 'market' | 'sweet' | 'adda' | 'home';

export interface Hotspot {
  x: number;
  z: number;
  /** What kinds of pull this place has (a tea stall is a tea stop by day and an adda by night). */
  kinds: readonly HotspotKind[];
}

/** Keyframes [hour, weight 0..1]; interpolated linearly and wrapping around midnight. */
const CURVES: Record<HotspotKind, readonly [number, number][]> = {
  station: [
    [0, 0.05],
    [5, 0.1],
    [7, 0.9],
    [9.5, 1],
    [11, 0.4],
    [15, 0.35],
    [17, 0.8],
    [19.5, 0.8],
    [22, 0.2],
    [24, 0.05],
  ],
  office: [
    [0, 0],
    [7, 0.15],
    [8.5, 1],
    [10, 0.8],
    [13, 0.35],
    [17, 0.3],
    [18.5, 0.5],
    [21, 0.05],
    [24, 0],
  ],
  tea: [
    [0, 0.05],
    [5, 0.3],
    [6.5, 0.7],
    [9, 0.6],
    [10.5, 1],
    [13, 1],
    [15, 0.7],
    [17.5, 0.9],
    [20, 0.4],
    [23, 0.1],
    [24, 0.05],
  ],
  market: [
    [0, 0],
    [6, 0.2],
    [9, 0.9],
    [12, 1],
    [14, 0.5],
    [16, 0.7],
    [19, 0.6],
    [21, 0.1],
    [24, 0],
  ],
  sweet: [
    [0, 0],
    [8, 0.2],
    [11, 0.4],
    [15, 0.5],
    [17, 0.9],
    [19.5, 1],
    [21.5, 0.6],
    [23, 0.1],
    [24, 0],
  ],
  adda: [
    [0, 0.1],
    [6, 0.1],
    [14, 0.4],
    [17, 0.9],
    [19.5, 1],
    [22, 0.7],
    [24, 0.1],
  ],
  home: [
    [0, 1],
    [5, 1],
    [7, 0.1],
    [17, 0.2],
    [19, 0.6],
    [21, 1],
    [24, 1],
  ],
};

const wrapHour = (h: number): number => ((h % 24) + 24) % 24;

/** How strongly people are drawn to places of this kind at `hour` (0..1). */
export function routineWeights(hour: number, kind: HotspotKind): number {
  const h = wrapHour(hour);
  const c = CURVES[kind];
  for (let i = 1; i < c.length; i++) {
    const [h1, w1] = c[i]!;
    if (h <= h1) {
      const [h0, w0] = c[i - 1]!;
      return w0 + ((w1 - w0) * (h - h0)) / (h1 - h0);
    }
  }
  return c[c.length - 1]![1];
}

/** Share of the pedestrian pool that is out and about at this hour (night is quiet). */
export function crowdScale(hour: number): number {
  const h = wrapHour(hour);
  if (h >= 23 || h < 4) return 0.3;
  if (h < 5.5) return 0.3 + ((h - 4) / 1.5) * 0.4;
  if (h < 7) return 0.7 + ((h - 5.5) / 1.5) * 0.3;
  if (h < 21) return 1;
  return 1 - ((h - 21) / 2) * 0.7;
}

/** True during the morning/evening commute, when people walk to or from the stations. */
export function isCommute(hour: number): boolean {
  const h = wrapHour(hour);
  return (h >= 7 && h < 10.5) || (h >= 17 && h < 19.5);
}

/** Pull of the hotspots on a spot: strongest hotspot weight times a distance falloff (0..1). */
export const HOTSPOT_RANGE = 35;

export interface Attraction {
  /** 0..1 */
  value: number;
  /** The hotspot responsible, or null when none is in range. */
  spot: Hotspot | null;
}

export function attractionAt(
  hour: number,
  hotspots: readonly Hotspot[],
  x: number,
  z: number,
): Attraction {
  let value = 0;
  let spot: Hotspot | null = null;
  for (const s of hotspots) {
    const d = Math.hypot(s.x - x, s.z - z);
    if (d >= HOTSPOT_RANGE) continue;
    let w = 0;
    for (const k of s.kinds) w = Math.max(w, routineWeights(hour, k));
    const v = w * (1 - d / HOTSPOT_RANGE);
    if (v > value) {
      value = v;
      spot = s;
    }
  }
  return { value, spot };
}

/** Chance (0..1) that a candidate pavement spot is accepted when re-seating a pedestrian. */
export function acceptSpot(attraction: number): number {
  return 0.3 + 0.7 * Math.min(1, attraction * 1.6);
}

/** Per-second rate at which a walking pedestrian stops for a while (1/40 baseline, up to 1/10). */
export function idleRate(attraction: number): number {
  return (1 / 40) * (1 + 3 * Math.min(1, attraction));
}

/**
 * Which way along the pavement a person should walk: +1 / -1 by the dot of the tangent with the
 * direction to the hotspot. In the commute they head to the hotspot, at night they head away
 * (homeward), otherwise 0 (no preference; the caller picks at random).
 */
export function preferredDir(
  hour: number,
  tangent: { x: number; z: number },
  from: { x: number; z: number },
  spot: { x: number; z: number } | null,
): 1 | -1 | 0 {
  if (!spot) return 0;
  const dot = (spot.x - from.x) * tangent.x + (spot.z - from.z) * tangent.z;
  if (Math.abs(dot) < 0.5) return 0;
  const h = wrapHour(hour);
  const toward = isCommute(hour) || (h >= 10 && h < 20);
  const away = h >= 21 || h < 5;
  if (away) return dot > 0 ? -1 : 1;
  if (toward) return dot > 0 ? 1 : -1;
  return 0;
}
