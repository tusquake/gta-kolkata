import { BRIDGE_DECK } from './constants';

/** Deck/ramp height along the bridge centre line (x in world units). */
export function bridgeHeight(x: number): number {
  const a = Math.abs(x);
  if (a <= 56) return BRIDGE_DECK;
  if (a >= 110) return 0;
  return (BRIDGE_DECK * (110 - a)) / 54;
}

/** Walkable/drivable surface height at a point: the bridge deck/ramps near z = 0, else flat ground. */
export function groundHeightAt(x: number, z: number): number {
  return Math.abs(z) <= 6.5 ? bridgeHeight(x) : 0;
}
