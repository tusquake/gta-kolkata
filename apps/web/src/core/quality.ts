/** Graphics quality presets (Low / Medium / High). Persisted in localStorage when available. */
export type Quality = 'low' | 'medium' | 'high';

export interface QualitySettings {
  pixelRatio: number;
  shadowMap: number;
  /** Chunk streaming radius (chunks of 80 units). */
  loadRadius: number;
  bloom: boolean;
  ssao: boolean;
  rainStreaks: number;
  pedestrians: number;
  traffic: number;
  /** Chunks within this many chunks of the player get full building detail (others: lite). */
  lodRadius: number;
  /** Cloud billboards instanced (0 disables the layer). */
  cloudPuffs: number;
  /** Seasonal flora and fairy lights (kash, shiuli, blossoms, Park Street lights). */
  seasonalDecor: boolean;
  /** Street clutter density 0..1 (hawkers, wires strands, garlands). */
  streetDetail: number;
}

export const QUALITY: Record<Quality, QualitySettings> = {
  low: {
    pixelRatio: 1,
    shadowMap: 1024,
    loadRadius: 2,
    bloom: false,
    ssao: false,
    rainStreaks: 1500,
    pedestrians: 40,
    traffic: 6,
    lodRadius: 1,
    cloudPuffs: 70,
    seasonalDecor: false,
    streetDetail: 0.4,
  },
  medium: {
    pixelRatio: 1.5,
    shadowMap: 2048,
    loadRadius: 3,
    bloom: true,
    ssao: false,
    rainStreaks: 4000,
    pedestrians: 100,
    traffic: 12,
    lodRadius: 2,
    cloudPuffs: 150,
    seasonalDecor: true,
    streetDetail: 0.75,
  },
  high: {
    pixelRatio: 2,
    shadowMap: 4096,
    loadRadius: 3,
    bloom: true,
    ssao: true,
    rainStreaks: 8000,
    pedestrians: 150,
    traffic: 20,
    lodRadius: 2,
    cloudPuffs: 220,
    seasonalDecor: true,
    streetDetail: 1,
  },
};

const KEY = 'gta-kolkata:quality';
const ORDER: Quality[] = ['low', 'medium', 'high'];

export const nextQuality = (q: Quality): Quality => ORDER[(ORDER.indexOf(q) + 1) % ORDER.length]!;

export function loadQuality(storage: Pick<Storage, 'getItem'> | null = safeStorage()): Quality {
  try {
    const v = storage?.getItem(KEY);
    if (v === 'low' || v === 'medium' || v === 'high') return v;
  } catch {
    /* storage blocked: fall through */
  }
  return 'medium';
}

export function saveQuality(
  q: Quality,
  storage: Pick<Storage, 'setItem'> | null = safeStorage(),
): void {
  try {
    storage?.setItem(KEY, q);
  } catch {
    /* ignore */
  }
}

function safeStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
