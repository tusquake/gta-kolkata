import * as THREE from 'three';
import type { MeshBuilder } from '../meshBuilder';

export type V3 = [number, number, number];

export type ArchetypeId =
  | 'shophouse-arcade'
  | 'mansion-columns'
  | 'lane-house'
  | 'clock-tower'
  | 'apartment'
  | 'godown'
  | 'cinema'
  | 'college'
  | 'shrine'
  | 'pharmacy-corner'
  | 'rowhouse'
  | 'ruin-mansion';

export type District = 'north' | 'park' | 'dock' | 'west' | 'south' | 'mixed';

/** Footprint and height chosen by an archetype (local frame: w across the front, d deep). */
export interface Plan {
  w: number;
  d: number;
  /** Main body height (the collider height). */
  h: number;
  storeys: number;
}

/** The meshes an archetype writes into (merged per chunk). */
export interface Builders {
  /** Facade material: tiled weathered wall texture + vertex colours. */
  upper: MeshBuilder;
  /** Shopfront material. */
  lower: MeshBuilder;
  /** Deco atlas (alpha-tested, double-sided): arches, lace, plants, laundry, tiles... */
  deco: MeshBuilder;
  /** Poster atlas: cinema hoardings, wall ads, name boards (lit at night). */
  poster: MeshBuilder;
  /** Thin utility wires as line-segment endpoints (x,y,z pairs). */
  wires: number[];
}

/** Everything an archetype needs to build one building. */
export interface BuildCtx extends Builders {
  f: Frame;
  w: number;
  d: number;
  h: number;
  storeys: number;
  tint: THREE.Color;
  accent: THREE.Color;
  uOff: number;
  vOff: number;
  /** First bay of the shop texture used by this building's shopfront. */
  shopBay: number;
  /** Detail RNG: separate stream, so the plan never depends on the detail level. */
  r: () => number;
  /** false for the lite (far) variant: skip small details. */
  full: boolean;
  district: District;
}

export interface Archetype {
  id: ArchetypeId;
  weight: number;
  /** Chooses footprint/height (uses the main RNG, identical for full and lite builds). */
  plan(rng: () => number): Plan;
  /** Palette: wall tints to choose from. */
  palette: number[];
  /** Builds the geometry (the collider uses plan.h). */
  build(c: BuildCtx): void;
}

export const FRONT: Record<number, { along: V3; normal: V3 }> = {
  0: { along: [1, 0, 0], normal: [0, 0, 1] },
  1: { along: [0, 0, -1], normal: [1, 0, 0] },
  2: { along: [-1, 0, 0], normal: [0, 0, -1] },
  3: { along: [0, 0, 1], normal: [-1, 0, 0] },
};

/**
 * Local frame of a building: lx runs along the front wall (to the right as seen from the
 * street), lz points out of the front, y up. Rotating by `facing` keeps shops facing the road.
 */
export class Frame {
  readonly along: V3;
  readonly normal: V3;
  constructor(
    readonly x: number,
    readonly z: number,
    readonly facing: 0 | 1 | 2 | 3,
  ) {
    this.along = FRONT[facing]!.along;
    this.normal = FRONT[facing]!.normal;
  }

  pt(lx: number, y: number, lz: number): V3 {
    return [
      this.x + this.along[0] * lx + this.normal[0] * lz,
      y,
      this.z + this.along[2] * lx + this.normal[2] * lz,
    ];
  }
}
