import type { LandmarkSite } from './landmarkTypes';

/**
 * Sites of the civic/culture/nature landmarks. Positions use a stylised, compressed geography:
 * the civic belt sits on the east bank north of the Maidan, the markets and lakes south of the
 * tram corridor, and the nature parks plus Howrah Station on the west bank.
 *
 * Every footprint keeps a ~10 m open plaza along its south (+z) edge, where the photo spot and
 * the collectible live. See landmarkLayoutB.test.ts for the placement rules.
 */
interface SiteSpec {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  /** Optional overrides; default collectible/photo spot sit in the south plaza. */
  collectible?: { x: number; z: number };
  photoSpot?: { x: number; z: number; yaw: number };
  clearRoads?: boolean;
}

const spec = (s: SiteSpec): LandmarkSite => ({
  id: s.id,
  x: s.x,
  z: s.z,
  w: s.w,
  d: s.d,
  clearRoads: s.clearRoads ?? true,
  discoverRadius: Math.round(Math.max(s.w, s.d) / 2 + 24),
  collectible: s.collectible ?? { x: s.x + s.w / 2 - 7, z: s.z + s.d / 2 - 4 },
  photoSpot: s.photoSpot ?? { x: s.x, z: s.z + s.d / 2 - 2, yaw: 0 },
});

export const ICONIC_B_SITES: LandmarkSite[] = [
  // East bank, civic belt north of the river-side Maidan (z -75..-35).
  spec({ id: 'writers-building', x: 130, z: -55, w: 70, d: 40 }),
  spec({ id: 'general-post-office', x: 196, z: -55, w: 50, d: 40 }),
  spec({ id: 'calcutta-high-court', x: 257, z: -55, w: 60, d: 40 }),
  spec({ id: 'town-hall', x: 318, z: -55, w: 50, d: 40 }),
  spec({ id: 'rabindra-sadan', x: 374, z: -55, w: 50, d: 40 }),
  // East bank, culture row north of the Maidan strip (z 33..77).
  spec({ id: 'nandan', x: 110, z: 55, w: 60, d: 44 }),
  spec({ id: 'academy-of-fine-arts', x: 305, z: 55, w: 50, d: 44 }),
  spec({ id: 'indian-museum', x: 373, z: 55, w: 70, d: 44 }),
  // East bank, east edge.
  spec({ id: 'sealdah-station', x: 385, z: 135, w: 70, d: 60 }),
  spec({ id: 'hogg-market', x: 380, z: 230, w: 68, d: 32 }),
  // East bank, south of the tram corridor: rows at z 214..262, 268..318, 324..370.
  spec({ id: 'mullick-ghat', x: 101, z: 238, w: 50, d: 48 }),
  spec({ id: 'kumartuli', x: 162, z: 238, w: 60, d: 48 }),
  spec({ id: 'coffee-house', x: 218, z: 238, w: 40, d: 48 }),
  spec({ id: 'presidency-senate-house', x: 279, z: 238, w: 70, d: 48 }),
  spec({ id: 'millennium-park', x: 121, z: 293, w: 90, d: 50 }),
  spec({ id: 'tangra-chinatown', x: 204, z: 293, w: 60, d: 44 }),
  spec({ id: 'gariahat-crossing', x: 267, z: 293, w: 50, d: 50 }),
  spec({ id: 'shyambazar-crossing', x: 101, z: 347, w: 50, d: 46 }),
  spec({ id: 'alipore-zoo-gate', x: 157, z: 346, w: 50, d: 44 }),
  spec({ id: 'dhakuria-rowing', x: 218, z: 346, w: 60, d: 44 }),
  // River column: cable-stayed bridge (decorative), north of the stadium.
  spec({
    id: 'vidyasagar-setu',
    x: 0,
    z: -330,
    w: 80,
    d: 30,
    clearRoads: false,
    // Both on the east bank: the river itself is not somewhere to stand.
    collectible: { x: 47, z: -324 },
    photoSpot: { x: 47, z: -316, yaw: Math.PI / 2 },
  }),
  // West bank (Howrah side).
  spec({ id: 'howrah-station', x: -150, z: -45, w: 70, d: 50 }),
  spec({ id: 'great-banyan', x: -330, z: -130, w: 80, d: 80 }),
  spec({ id: 'eco-park', x: -330, z: 130, w: 100, d: 80 }),
  spec({ id: 'rabindra-sarobar', x: -330, z: -250, w: 100, d: 80 }),
];
