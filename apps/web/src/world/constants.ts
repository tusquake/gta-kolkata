/**
 * World layout constants. Axes: +x = east, +z = south, +y = up. 1 unit ~ 1 m of a
 * stylised, compact Kolkata (landmarks are scaled down so they sit close together).
 *
 * The Hooghly flows north-south through x in [-40, 40] (chunk column 0).
 * Kolkata is on the east bank (+x), Howrah on the west bank (-x).
 */
export const CHUNK_SIZE = 80;
/** Chunk c covers [c*80 - 40, c*80 + 40], so chunk (0,0) is centred on the origin. */
export const CHUNK_OFFSET = CHUNK_SIZE / 2;
/** Chunks beyond this index (in either axis) are never built: the map is 11x11 chunks. */
export const MAX_CHUNK = 5;

export const RIVER_HALF_WIDTH = 40;
export const WATER_LEVEL = -1;
export const BED_LEVEL = -4;
export const BRIDGE_DECK = 5;

export const chunkCoord = (v: number): number => Math.floor((v + CHUNK_OFFSET) / CHUNK_SIZE);
export const chunkCenter = (c: number): number => c * CHUNK_SIZE;
export const chunkKey = (cx: number, cz: number): string => `${cx},${cz}`;

import { ICONIC_A_SITES } from './iconicSitesA';
import { ICONIC_B_SITES } from './iconicSitesB';
import { PANDAL_CLEAR, PANDAL_SITES } from './pandalSites';
import { zoneOf } from './landmarkTypes';

/** Rectangles kept free of generic buildings; clearRoads also removes roads inside them. */
export interface Zone {
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  clearRoads?: boolean;
}
export const OPEN_ZONES: Zone[] = [
  ...ICONIC_A_SITES.map(zoneOf),
  ...ICONIC_B_SITES.map(zoneOf),
  ...PANDAL_SITES.map((p) => ({
    name: p.id,
    minX: p.x - PANDAL_CLEAR,
    maxX: p.x + PANDAL_CLEAR,
    minZ: p.z - PANDAL_CLEAR,
    maxZ: p.z + PANDAL_CLEAR,
  })),
  { name: 'Maidan', minX: 150, maxX: 270, minZ: 40, maxZ: 160 },
  { name: 'Stadium', minX: 105, maxX: 205, minZ: -340, maxZ: -262, clearRoads: true },
  { name: 'ScienceCity', minX: 335, maxX: 432, minZ: 252, maxZ: 348, clearRoads: true },
  { name: 'PujaDistrict', minX: 70, maxX: 160, minZ: 100, maxZ: 180, clearRoads: true },
  { name: 'PrincepGhat', minX: 40, maxX: 80, minZ: -100, maxZ: -40 },
];

/** Landmark anchor points (world x, z). */
export const SITES = {
  victoria: { x: 210, z: 100 },
  stadium: { x: 155, z: -301 },
  scienceCity: { x: 385, z: 300 },
  pandal: { x: 115, z: 140 },
  princep: { x: 40, z: -70 },
};

export const inZone = (z: Zone, x: number, zz: number): boolean =>
  x > z.minX && x < z.maxX && zz > z.minZ && zz < z.maxZ;
