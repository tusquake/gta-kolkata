import { ICONIC_A_SITES } from './iconicSitesA';
import { ICONIC_B_SITES } from './iconicSitesB';
import { LANDMARK_BY_ID } from './landmarkIds';
import type { LandmarkSite } from './landmarkTypes';

/** The six landmarks built before the big landmark pass (positions match world/constants.ts). */
export const EXISTING_SITES: LandmarkSite[] = [
  {
    id: 'victoria-memorial',
    x: 210,
    z: 100,
    w: 118,
    d: 118,
    discoverRadius: 70,
    collectible: { x: 210, z: 128 },
    photoSpot: { x: 212, z: 172, yaw: 0 },
  },
  {
    id: 'howrah-bridge',
    x: 0,
    z: 0,
    w: 112,
    d: 14,
    discoverRadius: 40,
    collectible: { x: 0, z: 0 },
    photoSpot: { x: 120, z: -14, yaw: Math.PI / 2 },
  },
  {
    id: 'eden-gardens',
    x: 155,
    z: -301,
    w: 100,
    d: 78,
    discoverRadius: 60,
    collectible: { x: 155, z: -255 },
    photoSpot: { x: 155, z: -250, yaw: 0 },
  },
  {
    id: 'science-city',
    x: 385,
    z: 300,
    w: 97,
    d: 96,
    discoverRadius: 70,
    collectible: { x: 385, z: 266 },
    photoSpot: { x: 385, z: 362, yaw: 0 },
  },
  {
    id: 'princep-ghat',
    x: 40,
    z: -70,
    w: 40,
    d: 60,
    discoverRadius: 45,
    collectible: { x: 30, z: -70 },
    photoSpot: { x: 56, z: -70, yaw: Math.PI / 2 },
  },
  {
    id: 'puja-pandals',
    x: 115,
    z: 140,
    w: 90,
    d: 80,
    discoverRadius: 60,
    collectible: { x: 115, z: 144 },
    photoSpot: { x: 115, z: 206, yaw: 0 },
  },
];

/** Every landmark site on the map (existing + workstream A + workstream B). */
export const ALL_SITES: LandmarkSite[] = [...EXISTING_SITES, ...ICONIC_A_SITES, ...ICONIC_B_SITES];

const BY_ID = new Map(ALL_SITES.map((s) => [s.id, s]));

/** Site for a landmark id, or undefined if that landmark hasn't been placed (yet). */
export const siteById = (id: string): LandmarkSite | undefined => BY_ID.get(id);

/** Names for the HUD/discovery toast. */
export const landmarkName = (id: string): { bengali: string; english: string } => {
  const l = LANDMARK_BY_ID[id];
  return l ? { bengali: l.bengali, english: l.english } : { bengali: id, english: id };
};
