/**
 * CL01 river life, pure: when people bathe at the ghats, where the fishing boats sit and how
 * floating marigold garlands drift downstream. Nothing here is a hazard; bathing is normal.
 */
import { RIVER_HALF_WIDTH } from '../world/constants';
import { clamp01, dayWindow } from './shared';

export interface GhatSpot {
  id: string;
  /** Which bank: +1 east, -1 west. */
  side: 1 | -1;
  z: number;
}

/** Bathing ghats and the point on the bank where garlands are set afloat. */
export const GHATS: GhatSpot[] = [
  { id: 'princep', side: 1, z: -48 },
  { id: 'mullick', side: 1, z: 238 },
  { id: 'north', side: 1, z: -190 },
  { id: 'howrah', side: -1, z: -45 },
];

/** X where a bather stands: waist-deep, beside the quay wall. */
export const bathX = (g: GhatSpot): number => g.side * (RIVER_HALF_WIDTH - 1.6);

/** 0..1 how busy the ghats are: a morning dip, a quieter evening; rain thins it. */
export function batherLevel(hour: number, rain: number): number {
  const morning = dayWindow(hour, 5, 6.5, 8.5, 10.5);
  const evening = 0.3 * dayWindow(hour, 16.5, 17.2, 18.2, 19);
  return Math.max(morning, evening) * (1 - 0.5 * clamp01(rain));
}

/** Bathers at one ghat (0..max), a little different per ghat so they are not in lock step. */
export function batherCount(hour: number, rain: number, ghat: number, max = 4): number {
  const level = batherLevel(hour, rain) * (0.75 + (0.25 * ((ghat * 7) % 4)) / 3);
  return Math.round(level * max);
}

export type BatherAct = 'dip' | 'wash' | 'pray';

const ACTS: { act: BatherAct; len: number }[] = [
  { act: 'wash', len: 6 },
  { act: 'dip', len: 4 },
  { act: 'pray', len: 5 },
  { act: 'wash', len: 5 },
];
const ACT_CYCLE = ACTS.reduce((s, a) => s + a.len, 0);

/** What bather `i` is doing at time t (s): a repeating wash, dip and prayer, offset per person. */
export function batherAct(t: number, i: number): { act: BatherAct; u: number } {
  let c = (((t + i * 4.7) % ACT_CYCLE) + ACT_CYCLE) % ACT_CYCLE;
  for (const a of ACTS) {
    if (c < a.len) return { act: a.act, u: c / a.len };
    c -= a.len;
  }
  return { act: 'wash', u: 0 };
}

/** Where bather i of a ghat stands (spread along the bank) and which way they face (across). */
export function batherSlot(ghat: GhatSpot, i: number): { x: number; z: number; heading: number } {
  const zz = ghat.z + (i - 1.5) * 1.9 + (i % 2) * 0.4;
  const x = bathX(ghat) - ghat.side * (i % 2) * 1.1;
  // Mostly facing the water (towards the river centre), one in a while the other way.
  return { x, z: zz, heading: (-ghat.side * Math.PI) / 2 + (i === 2 ? 0.5 : 0) };
}

export interface BoatSpec {
  /** x across the river. */
  lane: number;
  anchorZ: number;
  phase: number;
}

export const BOATS: BoatSpec[] = [
  { lane: 26, anchorZ: -35, phase: 0.4 },
  { lane: -22, anchorZ: 60, phase: 2.1 },
  { lane: 30, anchorZ: 170, phase: 4.2 },
  { lane: -28, anchorZ: -130, phase: 5.5 },
];

/** Fishing boats are out at dawn and again towards dusk; the last two only go out at dawn. */
export function boatOut(hour: number, i: number): boolean {
  const dawn = hour >= 4.5 && hour < 10.5;
  const dusk = hour >= 16 && hour < 19.5;
  return i < 2 ? dawn || dusk : dawn;
}

/** A boat drifting a few metres up and down its anchor, broadside to the current. */
export function boatPose(
  t: number,
  b: BoatSpec,
): { x: number; z: number; heading: number; roll: number; cast: number } {
  const a = t * 0.03 + b.phase;
  return {
    x: b.lane + Math.sin(a * 0.7) * 1.5,
    z: b.anchorZ + Math.sin(a) * 6,
    heading: 1.35 + Math.sin(a * 1.3) * 0.18,
    roll: Math.sin(t * 0.8 + b.phase) * 0.04,
    // The fisherman's rod: 0 down, 1 raised for a cast, repeating every 14 s.
    cast: clamp01(Math.sin(((t + b.phase * 3) / 14) * Math.PI * 2) * 1.6),
  };
}

export const GARLAND_SPAN = 140;
export const GARLAND_SPEED = 0.7;
export const GARLANDS_PER_GHAT = 3;

/** 0..1 how many offerings are afloat: most at dawn, a few through the day. */
export function garlandRate(hour: number): number {
  return Math.max(0.15, dayWindow(hour, 4.5, 6, 10, 12), 0.6 * dayWindow(hour, 16, 17, 18.5, 19.5));
}

/**
 * Garland k of a ghat at time t: released at the bank and carried south (+z) by the river, drifting
 * slowly out towards midstream. `alive` is false for the ones not in the current rate or past the span.
 */
export function garlandPos(
  t: number,
  ghat: GhatSpot,
  k: number,
  rate: number,
  n = GARLANDS_PER_GHAT,
): { x: number; z: number; alive: boolean } {
  const travelled = (t * GARLAND_SPEED + (k * GARLAND_SPAN) / n) % GARLAND_SPAN;
  const out = RIVER_HALF_WIDTH - 5 - Math.min(16, travelled * 0.12);
  return {
    x: ghat.side * (out + Math.sin(travelled * 0.11 + k * 2) * 1.2),
    z: ghat.z + travelled,
    alive: k < Math.ceil(rate * n),
  };
}
