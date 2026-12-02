import RAPIER from '@dimforge/rapier3d-compat';
import { BRIDGE_DECK, RIVER_HALF_WIDTH, BED_LEVEL } from '../world/constants';

/** Axis-aligned box in world space (used for buildings). */
export interface BoxDef {
  x: number;
  y: number;
  z: number;
  hx: number;
  hy: number;
  hz: number;
}

const HALF_MAP = 442; // matches the last streamed chunk edge (MAX_CHUNK * 80 + 40)
const RAMP_START = 110; // where ramps meet the ground
const DECK_HALF_LENGTH = 56;
const DECK_HALF_WIDTH = 6.5;

/** Z-axis rotation quaternion. */
const rotZ = (a: number) => ({ x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) });

/**
 * Static world: banks, riverbed, invisible quay barriers, bridge deck + ramps with rails, and
 * map-edge walls. Mirrors the visuals in world/river.ts and world/bridge.ts.
 */
export function createStaticWorld(world: RAPIER.World): void {
  const box = (
    hx: number,
    hy: number,
    hz: number,
    x: number,
    y: number,
    z: number,
    rot = { x: 0, y: 0, z: 0, w: 1 },
  ) =>
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(hx, hy, hz)
        .setTranslation(x, y, z)
        .setRotation(rot)
        .setFriction(1),
    );

  // Land on each bank (top surface at y = 0) and the riverbed (top at BED_LEVEL).
  const bankHalf = (HALF_MAP + 40 - RIVER_HALF_WIDTH) / 2;
  for (const s of [-1, 1])
    box(bankHalf, 5, HALF_MAP + 40, s * (RIVER_HALF_WIDTH + bankHalf), -5, 0);
  box(RIVER_HALF_WIDTH + 1, 1, HALF_MAP + 40, 0, BED_LEVEL - 1, 0);

  // Quay barriers: keep walkers and cars out of the river (the bridge passes well above them).
  for (const s of [-1, 1]) box(0.6, 3.5, HALF_MAP, s * (RIVER_HALF_WIDTH + 0.6), -0.5, 0);

  // Map-edge walls.
  for (const s of [-1, 1]) {
    box(1, 6, HALF_MAP, s * HALF_MAP, 6, 0);
    box(HALF_MAP, 6, 1, 0, 6, s * HALF_MAP);
  }

  // Bridge deck and its side rails.
  box(DECK_HALF_LENGTH, 0.25, DECK_HALF_WIDTH, 0, BRIDGE_DECK - 0.25, 0);
  for (const s of [-1, 1])
    box(DECK_HALF_LENGTH, 0.8, 0.2, 0, BRIDGE_DECK + 0.8, s * (DECK_HALF_WIDTH + 0.2));

  // Ramps: thin slabs along the slope from (56, deck) down to (110, ground), both banks.
  const dx = RAMP_START - DECK_HALF_LENGTH;
  const dy = -BRIDGE_DECK;
  const len = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx); // slope of the east ramp (descending)
  const nx = -dy / len; // upward-facing unit normal of the slope
  const ny = dx / len;
  const midX = (DECK_HALF_LENGTH + RAMP_START) / 2;
  const midY = BRIDGE_DECK / 2;
  for (const s of [-1, 1]) {
    const rot = rotZ(s * angle);
    box(len / 2, 0.5, DECK_HALF_WIDTH, s * (midX - nx * 0.5), midY - ny * 0.5, 0, rot);
    for (const z of [-1, 1]) {
      box(
        len / 2,
        0.8,
        0.2,
        s * (midX + nx * 0.8),
        midY + ny * 0.8,
        z * (DECK_HALF_WIDTH + 0.2),
        rot,
      );
    }
  }
}
