import type { Zone } from './constants';

/** A recognisable Kolkata place on the map (used for zones, discovery, minimap, codex, missions). */
export interface LandmarkSite {
  /** Registry id, see landmarkIds.ts. */
  id: string;
  /** Centre of the footprint in world coordinates (x east, z south). */
  x: number;
  z: number;
  /** Footprint (axis-aligned); buildings and, if clearRoads, roads are removed inside it. */
  w: number;
  d: number;
  /** Remove roads that run through the footprint. */
  clearRoads?: boolean;
  /** Distance from (x, z) at which the player "discovers" it. Default: max(w, d) / 2 + 20. */
  discoverRadius?: number;
  /** A small keepsake the player can collect here (an activity/collectible for the landmark). */
  collectible?: { x: number; z: number };
  /** Where to stand (and which way to face, yaw as in the third-person camera) for the best photo. */
  photoSpot?: { x: number; z: number; yaw: number };
  /** Treated as worship place: vehicles slow down, horns muted, no chaos or police nearby. */
  sacred?: boolean;
}

export const zoneOf = (s: LandmarkSite): Zone => ({
  name: s.id,
  minX: s.x - s.w / 2,
  maxX: s.x + s.w / 2,
  minZ: s.z - s.d / 2,
  maxZ: s.z + s.d / 2,
  clearRoads: s.clearRoads ?? true,
});

export const discoverRadius = (s: LandmarkSite): number =>
  s.discoverRadius ?? Math.max(s.w, s.d) / 2 + 20;
