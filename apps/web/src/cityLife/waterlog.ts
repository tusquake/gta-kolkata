/** CL06 monsoon waterlogging, pure: how deep the water stands in low streets and what it does. */
import { clamp01, smooth, type RoadSample } from './shared';

export interface FloodSpot {
  x: number;
  z: number;
  tx: number;
  tz: number;
  /** 0.5..1: lower spots flood sooner and deeper. */
  lowness: number;
  /** Length along the road and half width of the water sheet (m). */
  length: number;
  half: number;
}

export const MAX_DEPTH = 0.4;

export function floodSpotFrom(s: RoadSample, lowness: number): FloodSpot {
  return { x: s.x, z: s.z, tx: s.tx, tz: s.tz, lowness, length: 16, half: s.half + 3 };
}

/** Wetness at which this spot starts to hold water. */
export const floodThreshold = (lowness: number): number => 0.95 - 0.5 * lowness;

/**
 * Depth in metres (0..0.4). Needs soaked ground (`wet`, see wetness.ts): low spots start to fill after
 * a drizzle, higher ones only in a downpour; it drains as the ground dries, and rain right now adds a bit.
 */
export function waterDepth(rain: number, wet: number, spot: Pick<FloodSpot, 'lowness'>): number {
  const base = smooth(floodThreshold(spot.lowness), 1, wet);
  const max = 0.12 + 0.28 * spot.lowness;
  const now = 0.7 + 0.3 * clamp01(rain / 0.7);
  return Math.min(MAX_DEPTH, max * Math.pow(base, 1.3) * now);
}

/** 0..1 how deep relative to the maximum. */
export const depthFrac = (depth: number): number => clamp01(depth / MAX_DEPTH);

/** Multiplier on a vehicle's speed through water this deep (1 dry, 0.45 at full depth). */
export function speedFactor(depth: number): number {
  return 1 - 0.55 * depthFrac(depth);
}

/** Multiplier on tyre grip (1 dry, 0.5 deep). */
export function tractionFactor(depth: number): number {
  return 1 - 0.5 * depthFrac(depth);
}

/** Per-second velocity decay that gives the slow-down: v *= exp(-k dt). 0 when dry. */
export function wadeDrag(depth: number): number {
  return depth < 0.03 ? 0 : 0.35 + 1.4 * depthFrac(depth);
}

/** Speed (m/s) traffic should wade through at: a crawl, never a standstill. */
export function trafficWadeSpeed(depth: number, limit = 9): number {
  return depth < 0.03 ? limit : Math.max(2.5, limit * speedFactor(depth) * 0.6);
}

/** Litter and drain overflow only appear in heavy rain (0..1). */
export function litterAmount(rain: number, wet: number): number {
  return smooth(0.55, 0.9, rain) * smooth(0.6, 1, wet);
}

/** True if a point lies inside the flooded rectangle of the spot. */
export function inFlood(x: number, z: number, spot: FloodSpot): boolean {
  const dx = x - spot.x;
  const dz = z - spot.z;
  const along = dx * spot.tx + dz * spot.tz;
  const across = dx * spot.tz - dz * spot.tx;
  return Math.abs(along) <= spot.length / 2 && Math.abs(across) <= spot.half;
}
