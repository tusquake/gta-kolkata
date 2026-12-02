import { shophouse, mansion, clockTower, college, ruin } from './colonial';
import { laneHouse, rowhouse, shrine } from './lane';
import { apartment, cinema, godown, pharmacy } from './modern';
import type { Archetype, ArchetypeId, District } from './types';
import { shopBaysOf, type ShopKind } from '../facade';

export * from './types';

/** Every building type, in a stable order. */
export const ARCHETYPES: Archetype[] = [
  shophouse,
  mansion,
  laneHouse,
  clockTower,
  apartment,
  godown,
  cinema,
  college,
  shrine,
  pharmacy,
  rowhouse,
  ruin,
];

export const ARCHETYPE_IDS: ArchetypeId[] = ARCHETYPES.map((a) => a.id);
export const archetypeById = (id: ArchetypeId): Archetype => ARCHETYPES.find((a) => a.id === id)!;

/** Which part of the city a point lies in: drives the mix of building types. */
export function districtAt(x: number, z: number): District {
  if (x < 0) return 'west';
  if (x < 150 && z > -200) return 'dock';
  if (z < -60) return 'north';
  if (z > 120 && z < 260) return 'park';
  if (z >= 260) return 'south';
  return 'mixed';
}

const BIAS: Record<District, Partial<Record<ArchetypeId, number>>> = {
  north: {
    'lane-house': 2.5,
    'ruin-mansion': 2,
    cinema: 1.6,
    college: 2.2,
    apartment: 0.5,
    godown: 0.4,
    shrine: 1.4,
  },
  park: {
    apartment: 2,
    'mansion-columns': 1.6,
    'pharmacy-corner': 1.5,
    'lane-house': 0.3,
    'ruin-mansion': 0.3,
    'clock-tower': 2,
  },
  dock: { godown: 3, 'shophouse-arcade': 1.3, apartment: 0.5, 'ruin-mansion': 1.2 },
  west: { godown: 2.5, 'lane-house': 1.5, 'ruin-mansion': 1.5, apartment: 0.5, cinema: 0.5 },
  south: { rowhouse: 2, apartment: 1.5, 'pharmacy-corner': 1.2, godown: 0.4 },
  mixed: {},
};

/** Selection weights at a point (district bias x archetype base weight x per-chunk favourites). */
export function archetypeWeights(x: number, z: number, favourites: ArchetypeId[] = []): number[] {
  const bias = BIAS[districtAt(x, z)];
  return ARCHETYPES.map((a) => a.weight * (bias[a.id] ?? 1) * (favourites.includes(a.id) ? 3 : 1));
}

/** Picks an archetype index from weights using a uniform random value in [0, 1). */
export function pickIndex(weights: number[], u: number): number {
  const total = weights.reduce((a, b) => a + b, 0);
  let t = u * total;
  for (let i = 0; i < weights.length; i++) {
    t -= weights[i]!;
    if (t < 0) return i;
  }
  return weights.length - 1;
}

/** Business types a building prefers on its ground floor (pharmacy corners, sweet shops...). */
export const SHOP_PREFERENCE: Partial<Record<ArchetypeId, ShopKind[]>> = {
  'pharmacy-corner': ['pharmacy', 'sweets', 'tea'],
  cinema: ['tea', 'general'],
  'clock-tower': ['cafe', 'books', 'textile'],
  apartment: ['general', 'pharmacy', 'hardware', 'fruit'],
  rowhouse: ['general', 'fruit', 'tea'],
  'lane-house': ['tea', 'sweets', 'general', 'books', 'fruit'],
  'shophouse-arcade': ['textile', 'hardware', 'books', 'sweets', 'cafe', 'general'],
};

/** First shop-texture bay for a building (consecutive bays share a business type). */
export function shopBayFor(id: ArchetypeId, u: number): number {
  const kinds = SHOP_PREFERENCE[id];
  const all: number[] = [];
  for (const k of kinds ??
    ([
      'sweets',
      'pharmacy',
      'tea',
      'cafe',
      'books',
      'textile',
      'hardware',
      'fruit',
      'general',
    ] as ShopKind[]))
    all.push(...shopBaysOf(k));
  return all[Math.floor(u * all.length) % all.length]!;
}
