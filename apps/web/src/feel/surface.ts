/**
 * FL01: what the player is standing on. Pure classification from the road data, the open zones
 * and the weather: road asphalt, pavement stone, grass, packed earth, wood (bridge deck) and
 * puddle/wet. A coarse grid index keeps `surfaceAt` cheap enough to call every step.
 */
import { OPEN_ZONES, RIVER_HALF_WIDTH, inZone } from '../world/constants';
import { ROADS, type RoadDef } from '../world/roadData';
import { COBBLE_ZONE, distanceToSegment, type RoadSegment } from '../world/roadGeometry';
import { puddleAmount } from '../world/realism/wetness';

export type Surface = 'asphalt' | 'stone' | 'grass' | 'earth' | 'wood' | 'puddle';
export const SURFACES: readonly Surface[] = [
  'asphalt',
  'stone',
  'grass',
  'earth',
  'wood',
  'puddle',
];

/** Footpath width beside avenues and streets (matches world/roadGeometry PAVE_W). */
export const PAVEMENT_WIDTH = 2.6;
/** Feet higher than this inside the bridge corridor means the timber deck/ramp. */
export const DECK_MIN_Y = 1.2;
/** The Howrah Bridge corridor (see world/terrain groundHeightAt). */
const BRIDGE_HALF_Z = 6.5;

const CELL = 40;
const key = (ix: number, iz: number): number => (ix + 512) * 1024 + (iz + 512);

/** Deterministic 0..1 hash of a 2 m cell, so a puddle stays where it is. */
export function cellHash(x: number, z: number): number {
  const a = Math.floor(x / 2);
  const b = Math.floor(z / 2);
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

interface Piece extends RoadSegment {
  paved: boolean;
}

export class SurfaceIndex {
  private readonly cells = new Map<number, Piece[]>();

  constructor(roads: readonly RoadDef[]) {
    roads.forEach((r, road) => {
      const paved = r.kind === 'avenue' || r.kind === 'street';
      const half = r.width / 2;
      for (let i = 0; i + 1 < r.points.length; i++) {
        const a = r.points[i]!;
        const b = r.points[i + 1]!;
        const piece: Piece = { ax: a[0], az: a[2], bx: b[0], bz: b[2], half, road, paved };
        const reach = half + PAVEMENT_WIDTH;
        const x0 = Math.floor((Math.min(a[0], b[0]) - reach) / CELL);
        const x1 = Math.floor((Math.max(a[0], b[0]) + reach) / CELL);
        const z0 = Math.floor((Math.min(a[2], b[2]) - reach) / CELL);
        const z1 = Math.floor((Math.max(a[2], b[2]) + reach) / CELL);
        for (let ix = x0; ix <= x1; ix++)
          for (let iz = z0; iz <= z1; iz++) {
            const k = key(ix, iz);
            const list = this.cells.get(k);
            if (list) list.push(piece);
            else this.cells.set(k, [piece]);
          }
      }
    });
  }

  /** 'road' on the carriageway, 'pave' on a footpath beside it, else null. */
  at(x: number, z: number): 'road' | 'pave' | null {
    const list = this.cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (!list) return null;
    let pave = false;
    for (const p of list) {
      const d = distanceToSegment(x, z, p);
      if (d <= p.half) return 'road';
      if (p.paved && d <= p.half + PAVEMENT_WIDTH) pave = true;
    }
    return pave ? 'pave' : null;
  }
}

let defaultIndex: SurfaceIndex | null = null;

/** Zone-based ground for places off the road network. */
function offRoad(x: number, z: number): Surface {
  for (const zone of OPEN_ZONES) {
    if (!inZone(zone, x, z)) continue;
    if (zone.name === 'Maidan') return 'grass';
    if (zone.name === 'PrincepGhat' || zone.name === 'PujaDistrict') return 'stone';
    return 'earth';
  }
  const ax = Math.abs(x);
  if (ax < RIVER_HALF_WIDTH + 18) return 'earth'; // the river bank
  // Broad, deterministic patches of grass between the buildings.
  return Math.sin(x * 0.021) * Math.sin(z * 0.027) > 0.25 ? 'grass' : 'earth';
}

/**
 * Classification. `y` is the height of the feet, `wet` the street wetness 0..1
 * (world/realism/wetness). `index` may be supplied for tests; default is the real road network.
 */
export function surfaceAt(
  x: number,
  z: number,
  y: number,
  wet: number,
  index?: SurfaceIndex,
): Surface {
  if (Math.abs(z) <= BRIDGE_HALF_Z && y > DECK_MIN_Y && Math.abs(x) < 120) return 'wood';
  const idx = index ?? (defaultIndex ??= new SurfaceIndex(ROADS));
  const hit = idx.at(x, z);
  const cobbled =
    x >= COBBLE_ZONE.minX &&
    x <= COBBLE_ZONE.maxX &&
    z >= COBBLE_ZONE.minZ &&
    z <= COBBLE_ZONE.maxZ;
  if (hit) {
    const wetStreet = puddleAmount(wet) * 0.85 > cellHash(x, z) && wet > 0.3;
    if (wetStreet) return 'puddle';
    return hit === 'pave' || cobbled ? 'stone' : 'asphalt';
  }
  if (Math.abs(x) < RIVER_HALF_WIDTH && y < 0.5) return 'puddle'; // wading in the shallows
  const ground = offRoad(x, z);
  // Rain turns bare earth to mud puddles, grass just gets wetter (still grass).
  if (ground === 'earth' && puddleAmount(wet) * 0.6 > cellHash(x, z)) return 'puddle';
  return ground;
}
