import { BRIDGE_DECK } from './constants';

/** [x, y, z] point. y is elevation (bridges/ramps); flat roads use 0. */
export type Vec3 = [number, number, number];
export type RoadKind = 'avenue' | 'street' | 'lane' | 'bridge';

/** The project's road format. scripts/osm-import.mjs emits exactly this shape. */
export interface RoadDef {
  id: string;
  name: string;
  kind: RoadKind;
  width: number;
  points: Vec3[];
}

export const ROAD_WIDTH: Record<RoadKind, number> = { avenue: 14, bridge: 12, street: 9, lane: 6 };

const p = (x: number, z: number, y = 0): Vec3 => [x, y, z];
const road = (id: string, name: string, kind: RoadKind, points: Vec3[]): RoadDef => ({
  id,
  name,
  kind,
  width: ROAD_WIDTH[kind],
  points,
});

/** Hand-placed arteries inspired by the real layout (compact, straightened). */
const ARTERIES: RoadDef[] = [
  // Howrah Bridge Rd <-> Esplanade: one road, ramping up to the deck at x = +-56.
  road('howrah-bridge-rd', 'Howrah Bridge Rd', 'bridge', [
    p(-440, 0),
    p(-110, 0),
    p(-56, 0, BRIDGE_DECK),
    p(56, 0, BRIDGE_DECK),
    p(110, 0),
    p(440, 0),
  ]),
  // Riverside roads stop at the bridge ramps instead of passing through them.
  road('strand-rd-n', 'Strand Road', 'avenue', [p(58, -440), p(58, -14)]),
  road('strand-rd-s', 'Strand Road', 'avenue', [p(58, 14), p(58, 440)]),
  road('gt-road-n', 'GT Road', 'avenue', [p(-58, -440), p(-58, -14)]),
  road('gt-road-s', 'GT Road', 'avenue', [p(-58, 14), p(-58, 440)]),
  road('park-street', 'Park Street', 'avenue', [p(58, 190), p(440, 190)]),
  road('college-street', 'College Street', 'street', [p(170, -440), p(170, -6)]),
  road('ajc-bose-rd', 'AJC Bose Road', 'avenue', [
    p(290, -440),
    p(290, -80),
    p(330, 80),
    p(330, 440),
  ]),
  road('howrah-station-rd', 'Howrah Station Rd', 'avenue', [p(-440, -130), p(-58, -130)]),
  road('howrah-south-rd', 'Foreshore Rd', 'street', [p(-440, 140), p(-58, 140)]),
];

/** Fills blocks with a lane grid so the city feels dense. */
function lanes(): RoadDef[] {
  const out: RoadDef[] = [];
  for (const z of [-360, -260, -180, -90, 90, 280, 380]) {
    out.push(road(`e-lane-z${z}`, 'Lane', 'lane', [p(58, z), p(440, z)]));
  }
  for (const x of [115, 235, 365, 420]) {
    out.push(road(`e-lane-x${x}`, 'Lane', 'lane', [p(x, -440), p(x, -8)]));
    out.push(road(`e-lane-x${x}-s`, 'Lane', 'lane', [p(x, 8), p(x, 440)]));
  }
  for (const z of [-360, -250, -60, 60, 230, 330]) {
    out.push(road(`w-lane-z${z}`, 'Lane', 'lane', [p(-440, z), p(-58, z)]));
  }
  for (const x of [-120, -240, -360]) {
    out.push(road(`w-lane-x${x}`, 'Lane', 'lane', [p(x, -440), p(x, -8)]));
    out.push(road(`w-lane-x${x}-s`, 'Lane', 'lane', [p(x, 8), p(x, 440)]));
  }
  return out;
}

/**
 * If apps/web/src/world/data/osm-roads.json exists (written by scripts/osm-import.mjs)
 * it replaces the hand-made network. Vite resolves the glob at build time, so a missing
 * file is simply an empty object.
 */
const osmOverride = import.meta.glob<RoadDef[]>('./data/osm-roads.json', {
  eager: true,
  import: 'default',
});

export const ROADS: RoadDef[] = Object.values(osmOverride)[0] ?? [...ARTERIES, ...lanes()];
