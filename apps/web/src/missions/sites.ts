import { siteById } from '../world/landmarkSites';

/** Fallback centres (x, z) used if a landmark has not been placed; mirrors the world data. */
const FALLBACK: Record<string, [number, number]> = {
  'victoria-memorial': [210, 100],
  'howrah-bridge': [0, 0],
  'eden-gardens': [155, -301],
  'science-city': [385, 300],
  'princep-ghat': [40, -70],
  'puja-pandals': [115, 140],
  'kalighat-temple': [262, -217],
  'marble-palace': [156, -217],
  'jorasanko-thakurbari': [211, -217],
  'nakhoda-mosque': [150, -139],
  'st-pauls-cathedral': [99, -217],
  'dakshineswar-kali-temple': [107, -139],
  'writers-building': [125, -55],
  'general-post-office': [193, -55],
  'town-hall': [319, -55],
  nandan: [110, 55],
  'academy-of-fine-arts': [305, 55],
  'indian-museum': [373, 55],
  'sealdah-station': [385, 135],
  'hogg-market': [380, 230],
  'mullick-ghat': [101, 238],
  kumartuli: [162, 238],
  'coffee-house': [218, 238],
  'presidency-senate-house': [279, 238],
  'millennium-park': [121, 293],
  'tangra-chinatown': [204, 293],
  'gariahat-crossing': [267, 293],
  'shyambazar-crossing': [101, 346],
  'alipore-zoo-gate': [157, 346],
  'dhakuria-rowing': [218, 346],
  'howrah-station': [-150, -45],
  'great-banyan': [-330, -130],
  'eco-park': [-330, 130],
  'rabindra-sarobar': [-330, -250],
};

export const MAP_LIMIT = 420;
export interface Pos {
  x: number;
  z: number;
}

const clamp = (v: number): number => Math.max(-MAP_LIMIT, Math.min(MAP_LIMIT, v));

/** Centre of a landmark (fallback table, then the origin, when it is missing). */
export function centreOf(id: string): Pos {
  const s = siteById(id);
  if (s) return { x: s.x, z: s.z };
  const f = FALLBACK[id];
  return f ? { x: f[0], z: f[1] } : { x: 0, z: 0 };
}

/** Open plaza on the south edge of a landmark (where visitors stand), optionally shifted. */
export function plazaOf(id: string, dx = 0, dz = 0): Pos {
  const s = siteById(id);
  const base = s ? { x: s.x, z: s.z + s.d / 2 - 2 } : centreOf(id);
  return { x: clamp(base.x + dx), z: clamp(base.z + dz) };
}

/** A point near a landmark: centre shifted by (dx, dz). */
export function nearOf(id: string, dx = 0, dz = 0): Pos {
  const c = centreOf(id);
  return { x: clamp(c.x + dx), z: clamp(c.z + dz) };
}

/** Safe-position clamp for hand-written coordinates. */
export const safePos = (x: number, z: number): Pos => ({ x: clamp(x), z: clamp(z) });
