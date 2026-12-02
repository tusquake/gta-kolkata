import type { RouteDef } from './route';

/**
 * NPC routes over the real road network. Traffic drives on the LEFT (India) along these centre
 * lines offset to the left of travel; pedestrians use the pavements beside them.
 * Every edge below lies on an existing road (see world/roadData.ts) and avoids landmark zones.
 */
const AVE = 14;
const LANE = 6;

export const ROUTE_DEFS: RouteDef[] = [
  // East bank, north block: Strand Road, lane z=-360, lane x=420, lane z=-90.
  {
    id: 'east-north',
    closed: true,
    pts: [
      [58, -360],
      [420, -360],
      [420, -90],
      [58, -90],
    ],
    widths: [LANE, LANE, LANE, AVE],
  },
  // East bank, south block: lane z=90, AJC Bose Road x=330, lane z=380, Strand Road.
  {
    id: 'east-south',
    closed: true,
    pts: [
      [58, 90],
      [330, 90],
      [330, 380],
      [58, 380],
    ],
    widths: [LANE, AVE, LANE, AVE],
  },
  // West bank (Howrah) blocks.
  {
    id: 'west-north',
    closed: true,
    pts: [
      [-58, -250],
      [-58, -130],
      [-240, -130],
      [-240, -250],
    ],
    widths: [AVE, AVE, LANE, LANE],
  },
  {
    id: 'west-south',
    closed: true,
    pts: [
      [-58, 60],
      [-58, 230],
      [-240, 230],
      [-240, 60],
    ],
    widths: [AVE, LANE, LANE, LANE],
  },
  // Howrah Bridge: one open route per direction (bridge road is 12 wide, z = 0).
  {
    id: 'bridge-east',
    closed: false,
    pts: [
      [-400, 0],
      [400, 0],
    ],
    widths: [12],
  },
  {
    id: 'bridge-west',
    closed: false,
    pts: [
      [400, 0],
      [-400, 0],
    ],
    widths: [12],
  },
];

/** Pedestrian crossings: a point on an edge of a route (edge index + fraction along it). */
export interface CrossingDef {
  route: string;
  edge: number;
  t: number;
}
export const CROSSING_DEFS: CrossingDef[] = [
  { route: 'east-north', edge: 3, t: 0.45 },
  { route: 'east-north', edge: 1, t: 0.5 },
  { route: 'east-north', edge: 0, t: 0.3 },
  { route: 'east-south', edge: 3, t: 0.4 },
  { route: 'east-south', edge: 1, t: 0.5 },
  { route: 'east-south', edge: 0, t: 0.55 },
  { route: 'west-north', edge: 0, t: 0.5 },
  { route: 'west-north', edge: 1, t: 0.45 },
  { route: 'west-south', edge: 0, t: 0.5 },
  { route: 'west-south', edge: 1, t: 0.4 },
];
