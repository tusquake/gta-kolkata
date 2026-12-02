import type { LandmarkSite } from './landmarkTypes';

/**
 * Religious/heritage landmarks (workstream A).
 *
 * Geography is stylised and compressed: all 14 sit in the north-east block (x 72..410,
 * z -350..-100) inside the 'east-north' NPC loop, clear of the Stadium zone and >= 6 m apart.
 * Row 1 (z ~ -310): Shahid Minar beside the Stadium, Fort William, Raj Bhavan (the Maidan
 * "civic" corner). Row 2 (z -217): St Paul's .. Mother House. Row 3 (z -139): temples and mosque.
 * Every landmark faces +z (south). Models keep a 3 m walkable ring inside the footprint.
 */

/** Photo spot on the front ring (south edge) looking at the landmark centre. */
function shot(cx: number, cz: number, d: number, ox = 0) {
  const x = cx + ox;
  const z = cz + d / 2 - 1.5;
  const yaw = Math.round(Math.atan2(-(cx - x), -(cz - z)) * 100) / 100;
  return { x, z, yaw };
}

function site(
  id: string,
  x: number,
  z: number,
  w: number,
  d: number,
  o: { sacred?: boolean; photoX?: number; keepZ?: number } = {},
): LandmarkSite {
  const s: LandmarkSite = {
    id,
    x,
    z,
    w,
    d,
    clearRoads: true,
    discoverRadius: Math.max(w, d) / 2 + 24,
    // Keepsake on the west side ring (a walkable strip just inside the footprint edge).
    collectible: { x: x - w / 2 + 1.5, z: z + (o.keepZ ?? 8) },
    photoSpot: shot(x, z, d, o.photoX ?? 0),
  };
  if (o.sacred) s.sacred = true;
  return s;
}

export const ICONIC_A_SITES: LandmarkSite[] = [
  // Row 1, north-east: Maidan-side heritage.
  site('shahid-minar', 86, -300, 22, 30),
  site('fort-william', 260, -308, 90, 80, { photoX: -14, keepZ: 12 }),
  site('raj-bhavan', 345, -316, 60, 60, { photoX: 8 }),
  // Row 2 (z = -217).
  site('st-pauls-cathedral', 99, -217, 50, 64, { sacred: true, photoX: -8 }),
  site('marble-palace', 156, -217, 48, 64, { photoX: 6 }),
  site('jorasanko-thakurbari', 211, -217, 46, 64),
  site('kalighat-temple', 262, -217, 40, 64, { sacred: true }),
  site('armenian-church', 310, -217, 40, 64, { sacred: true, photoX: -6 }),
  site('mother-house', 358, -217, 40, 64, { sacred: true }),
  // Row 3 (z = -139).
  site('dakshineswar-kali-temple', 107, -139, 66, 70, { sacred: true, keepZ: 12 }),
  site('belur-math', 181, -139, 66, 70, { sacred: true, photoX: 10, keepZ: 12 }),
  site('pareshnath-jain-temple', 252, -139, 60, 70, { sacred: true, keepZ: 12 }),
  site('nakhoda-mosque', 315, -139, 50, 70, { sacred: true }),
  site('birla-planetarium', 373, -139, 50, 70, { photoX: -8 }),
];
