/**
 * CR04 Hawkers and street performers (pure): six fixed hawker spots that call out their wares
 * (dialogue contexts `hawk-<kind>`), and three performer spots (a dhak-and-kansor busker pair on
 * the Park Street side, a baul singer near the Maidan, a mime and magic-trick man near the
 * Esplanade) that gather a small audience and play a short tune when you are within 20 m.
 * Spots are anchored to world coordinates and snapped onto the nearest unused street stall, so
 * they stand on a real pavement. The hub (people/styleHub.ts) draws them and audio/busk.ts
 * makes the sound.
 */

export type HawkerKind = 'flowers' | 'toys' | 'cha' | 'dab' | 'badam' | 'gamchha';
export type PerformerKind = 'dhak' | 'baul' | 'mime';

export interface Pos {
  x: number;
  z: number;
}

export interface HawkerSpot {
  id: string;
  kind: HawkerKind;
  anchor: Pos;
  bn: string;
  en: string;
  /** Hours (0-24) the hawker works; `from > to` wraps past midnight. */
  from: number;
  to: number;
}

export interface PerformerSpot {
  id: string;
  kind: PerformerKind;
  anchor: Pos;
  bn: string;
  en: string;
  from: number;
  to: number;
  /** Performers on the spot (the dhak and the kansor play as a pair). */
  members: number;
}

export const HAWKERS: readonly HawkerSpot[] = [
  {
    id: 'hawk-mullick',
    kind: 'flowers',
    anchor: { x: 101, z: 238 },
    bn: 'ফুলওয়ালা',
    en: 'Flower seller',
    from: 6,
    to: 12,
  },
  {
    id: 'hawk-sealdah',
    kind: 'toys',
    anchor: { x: 385, z: 135 },
    bn: 'বেলুনওয়ালা',
    en: 'Balloon and toy seller',
    from: 8,
    to: 20,
  },
  {
    id: 'hawk-howrah',
    kind: 'cha',
    anchor: { x: -150, z: -45 },
    bn: 'ভাঁড়ের চা-ওয়ালা',
    en: 'Tea walker',
    from: 5,
    to: 22,
  },
  {
    id: 'hawk-gariahat',
    kind: 'dab',
    anchor: { x: 267, z: 293 },
    bn: 'ডাবওয়ালা',
    en: 'Coconut seller',
    from: 10,
    to: 19,
  },
  {
    id: 'hawk-shyambazar',
    kind: 'badam',
    anchor: { x: 101, z: 347 },
    bn: 'বাদামওয়ালা',
    en: 'Peanut seller',
    from: 15,
    to: 21,
  },
  {
    id: 'hawk-hogg',
    kind: 'gamchha',
    anchor: { x: 380, z: 230 },
    bn: 'গামছাওয়ালা',
    en: 'Gamchha seller',
    from: 9,
    to: 20,
  },
];

export const PERFORMERS: readonly PerformerSpot[] = [
  {
    id: 'show-park-street',
    kind: 'dhak',
    anchor: { x: 340, z: 15 },
    bn: 'ঢাক আর কাঁসর',
    en: 'Dhak and kansor buskers',
    from: 15,
    to: 22,
    members: 2,
  },
  {
    id: 'show-maidan',
    kind: 'baul',
    anchor: { x: 160, z: 20 },
    bn: 'বাউল গায়ক',
    en: 'Baul singer',
    from: 7,
    to: 19,
    members: 1,
  },
  {
    id: 'show-esplanade',
    kind: 'mime',
    anchor: { x: 250, z: -20 },
    bn: 'ম্যাজিকওয়ালা',
    en: 'Mime and magic-trick man',
    from: 11,
    to: 21,
    members: 1,
  },
];

/** Where the tailor shops stand (ring marker, key E). */
export const TAILOR_ANCHORS: readonly Pos[] = [
  { x: 250, z: 300 },
  { x: 365, z: 215 },
];

export const BUSK_RANGE = 20;
export const TIP_RANGE = 4;
export const TIP_AMOUNT = 10;
export const TIP_COOLDOWN = 6;

/** True while `hour` falls in [from, to), wrapping past midnight when from > to. */
export function isActive(spec: { from: number; to: number }, hour: number): boolean {
  const h = ((hour % 24) + 24) % 24;
  return spec.from <= spec.to ? h >= spec.from && h < spec.to : h >= spec.from || h < spec.to;
}

export const hawkContext = (k: HawkerKind): string => `hawk-${k}`;

/** Seconds until a hawker's next call. */
export function nextCallDelay(rng: () => number = Math.random): number {
  return 12 + rng() * 10;
}

/**
 * Puts each anchor on the nearest street stall nobody else has taken (within `maxDist`), nudged
 * `side` metres sideways; with no stall in reach the anchor itself is used.
 */
export function snapToStalls(
  anchors: readonly Pos[],
  stalls: readonly Pos[],
  side = 2.6,
  maxDist = 90,
): Pos[] {
  const used = new Set<number>();
  return anchors.map((a) => {
    let best = -1;
    let bd = maxDist;
    stalls.forEach((s, i) => {
      if (used.has(i)) return;
      const d = Math.hypot(s.x - a.x, s.z - a.z);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    if (best < 0) return { x: a.x, z: a.z };
    used.add(best);
    return { x: stalls[best]!.x + side, z: stalls[best]!.z };
  });
}

/** How many people stop to listen: three to five. */
export function audienceSize(rng: () => number = Math.random): number {
  return 3 + Math.min(2, Math.floor(rng() * 3));
}

export interface Seat {
  x: number;
  z: number;
  /** Heading that faces the performers. */
  yaw: number;
}

/** Listeners spread on an arc 2.4 to 3.4 m in front of the performers, all facing them. */
export function audienceSeats(
  center: Pos,
  count: number,
  facing = 0,
  rng: () => number = Math.random,
): Seat[] {
  const seats: Seat[] = [];
  for (let i = 0; i < count; i++) {
    const a = facing + (count === 1 ? 0 : (i / (count - 1) - 0.5) * 2.2);
    const r = 2.4 + rng();
    const x = center.x + Math.sin(a) * r;
    const z = center.z + Math.cos(a) * r;
    seats.push({ x, z, yaw: Math.atan2(center.x - x, center.z - z) });
  }
  return seats;
}

/** Performer positions: a pair stands side by side, a soloist in the middle. */
export function performerSlots(center: Pos, members: number): Pos[] {
  return Array.from({ length: members }, (_, i) => ({
    x: center.x + (members === 1 ? 0 : (i - (members - 1) / 2) * 1.6),
    z: center.z,
  }));
}

/** Volume (0..1) of a performance heard from `distance` metres; silent beyond 20 m. */
export function buskVolume(distance: number): number {
  if (!(distance < BUSK_RANGE)) return 0;
  return Math.max(0, 1 - distance / BUSK_RANGE) ** 1.5;
}
