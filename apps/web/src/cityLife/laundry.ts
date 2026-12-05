/** CL04 washing lines and balcony life, pure placement and schedules. */
import type { Pose } from '../characters/characterModel';
import { clamp01, dayWindow, seeded, type RoadSample } from './shared';

export type ClothKind = 'sari' | 'lungi' | 'towel' | 'shirt';

export interface Cloth {
  /** Position along the line, 0..1. */
  t: number;
  kind: ClothKind;
  color: number;
  /** Hanging length and width (m). */
  len: number;
  wid: number;
  phase: number;
}

export interface WashingLine {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  /** Height of the line (m). */
  y: number;
  cloths: Cloth[];
}

const SARI = [0xc4162a, 0x1f6f8b, 0xf2a900, 0x6a4c93, 0x2e8b57, 0xe85d9a, 0xf5f0e1];
const LUNGI = [0x3a5f9e, 0x2f8f9d, 0x7a3b2e, 0x4a4a4a, 0x5a7d3a];
const KINDS: Record<ClothKind, { len: [number, number]; wid: [number, number]; colors: number[] }> =
  {
    sari: { len: [1.7, 2.2], wid: [0.9, 1.1], colors: SARI },
    lungi: { len: [1.0, 1.2], wid: [0.8, 0.9], colors: LUNGI },
    towel: { len: [0.9, 1.1], wid: [0.5, 0.6], colors: [0xf5f0e1, 0x9ec5d4, 0xe0b0a0] },
    shirt: { len: [0.7, 0.8], wid: [0.45, 0.55], colors: [0xe8e2d0, 0x6e9bc5, 0xcf6a87, 0xd9a441] },
  };

/** A line strung across the lane at the given road point, up between the upper floors. */
export function washingLine(s: RoadSample, seed: number): WashingLine {
  const rng = seeded(seed);
  const reach = s.half + 3.2;
  const nx = s.tz;
  const nz = -s.tx;
  const y = 6.2 + rng() * 1.6;
  const kinds: ClothKind[] = ['sari', 'sari', 'lungi', 'towel', 'shirt'];
  const n = 5 + Math.floor(rng() * 4);
  const cloths: Cloth[] = [];
  for (let i = 0; i < n; i++) {
    const kind = kinds[Math.floor(rng() * kinds.length)]!;
    const k = KINDS[kind];
    cloths.push({
      t: (i + 0.5 + (rng() - 0.5) * 0.4) / n,
      kind,
      color: k.colors[Math.floor(rng() * k.colors.length)]!,
      len: k.len[0] + rng() * (k.len[1] - k.len[0]),
      wid: k.wid[0] + rng() * (k.wid[1] - k.wid[0]),
      phase: rng() * 6.28,
    });
  }
  return {
    ax: s.x + nx * reach,
    az: s.z + nz * reach,
    bx: s.x - nx * reach,
    bz: s.z - nz * reach,
    y,
    cloths,
  };
}

/** Washing is out on dry days between early morning and late afternoon. */
export function laundryOut(hour: number, rain: number): boolean {
  return rain < 0.2 && hour >= 6.5 && hour < 17.5;
}

/** How hard the wind pushes the cloth (0..1), a bit stronger in the afternoon and in a storm. */
export function clothSway(hour: number, rain: number): number {
  return clamp01(0.3 + 0.3 * dayWindow(hour, 10, 13, 16, 18) + rain * 0.5);
}

/** Sag of a line at 0..1 along it (m below its ends). */
export const lineSag = (t: number): number => 0.5 * 4 * t * (1 - t) * 0.5;

export interface BalconySlot {
  x: number;
  z: number;
  /** The way the figure faces (towards the road). */
  heading: number;
  y: number;
}

/** A balcony just outside the lane at a road point, on the given side (+1 left, -1 right). */
export function balconySlot(s: RoadSample, side: 1 | -1): BalconySlot {
  const nx = s.tz * side;
  const nz = -s.tx * side;
  const off = s.half + 1.9;
  return {
    x: s.x + nx * off,
    z: s.z + nz * off,
    heading: Math.atan2(-nx, -nz),
    y: 4.2,
  };
}

export type BalconyAct = 'water' | 'wave' | 'rest' | null;

/**
 * What the person on a balcony does: water plants in the morning and early evening, rest on the
 * rail at other times, wave when the player passes close on foot. Nobody is out at night or in rain.
 */
export function balconyAct(
  hour: number,
  rain: number,
  slotIdx: number,
  playerClose: boolean,
): BalconyAct {
  if (rain > 0.4 || hour < 6 || hour >= 21) return null;
  if (playerClose && slotIdx % 3 !== 2) return 'wave';
  const water = (hour >= 6.5 && hour < 9.5) || (hour >= 16 && hour < 18);
  return water ? 'water' : slotIdx % 2 === 0 ? 'rest' : null;
}

export function balconyPose(act: BalconyAct): Pose | null {
  return act === 'water' ? 'water' : act === 'wave' ? 'wave' : null;
}
