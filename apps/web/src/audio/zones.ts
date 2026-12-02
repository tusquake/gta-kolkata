/**
 * Music/ambience zones. A zone id is a landmark id (world/landmarkIds.ts) or one of the special
 * zones below. ZONE_PLAYLISTS lists track ids in order of preference; the music manager rotates
 * through a playlist after a couple of loops.
 */

export const SPECIAL_ZONES = [
  'park-street',
  'maidan',
  'river',
  'puja',
  'mahalaya',
  'tram',
  'metro',
  'general',
] as const;

const TEMPLES = [
  'dakshineswar-kali-temple',
  'belur-math',
  'kalighat-temple',
  'pareshnath-jain-temple',
];
/** Mosque, churches and Mother House: no bells or percussion, only a quiet pad. */
const QUIET_SACRED = ['nakhoda-mosque', 'st-pauls-cathedral', 'armenian-church', 'mother-house'];
const MAIDAN = ['victoria-memorial', 'eden-gardens', 'fort-william', 'shahid-minar', 'raj-bhavan'];
const RIVER = [
  'princep-ghat',
  'mullick-ghat',
  'howrah-bridge',
  'vidyasagar-setu',
  'dhakuria-rowing',
  'rabindra-sarobar',
];
const PARKS = ['millennium-park', 'eco-park', 'great-banyan', 'alipore-zoo-gate'];
const TRANSIT = ['sealdah-station', 'howrah-station'];
const MARKETS = ['hogg-market', 'gariahat-crossing', 'shyambazar-crossing', 'tangra-chinatown'];
const CIVIC = [
  'writers-building',
  'general-post-office',
  'calcutta-high-court',
  'town-hall',
  'rabindra-sadan',
  'nandan',
  'academy-of-fine-arts',
  'indian-museum',
  'presidency-senate-house',
  'marble-palace',
  'jorasanko-thakurbari',
];

/** Zones where music is always quiet and horns are muted unless the caller says otherwise. */
export const SACRED_ZONES: ReadonlySet<string> = new Set([...TEMPLES, ...QUIET_SACRED]);

export const isSacredZone = (zone: string): boolean => SACRED_ZONES.has(zone);

function fill(ids: readonly string[], tracks: readonly string[]): [string, readonly string[]][] {
  return ids.map((id) => [id, tracks]);
}

export const ZONE_PLAYLISTS: Readonly<Record<string, readonly string[]>> = Object.fromEntries([
  ...fill(TEMPLES, ['temple-calm']),
  ...fill(QUIET_SACRED, ['night-city']),
  ...fill([...MAIDAN, 'maidan'], ['baul-maidan', 'adda-lofi']),
  ...fill([...RIVER, 'river'], ['baul-river']),
  ...fill(PARKS, ['baul-river', 'baul-maidan']),
  ...fill(TRANSIT, ['tram-soundscape']),
  ...fill(['tram'], ['tram-soundscape']),
  ...fill(['metro-station', 'metro'], ['tram-soundscape', 'night-city']),
  ...fill(MARKETS, ['adda-lofi']),
  ...fill(CIVIC, ['adda-lofi']),
  ...fill(['science-city', 'birla-planetarium'], ['night-city', 'adda-lofi']),
  ...fill(['puja-pandals', 'puja'], ['puja-festive', 'dhunuchi']),
  ...fill(['kumartuli'], ['adda-lofi', 'baul-maidan']),
  ...fill(['mahalaya'], ['mahalaya-dawn']),
  ...fill(['park-street'], ['park-street-jazz']),
  ...fill(['coffee-house'], ['adda-lofi', 'park-street-jazz']),
  ...fill(['general'], ['adda-lofi', 'baul-maidan']),
]);

/** Zones where the Durga Puja festival season adds the festive tracks. */
export const PUJA_AFFINE_ZONES: ReadonlySet<string> = new Set([
  'general',
  'puja',
  'puja-pandals',
  'kumartuli',
  ...MARKETS,
]);

/** Zones that keep their own music at night instead of switching to the quiet night track. */
export const NIGHT_KEEP_ZONES: ReadonlySet<string> = new Set([
  'park-street',
  'puja',
  'puja-pandals',
  'mahalaya',
  'tram',
  'metro',
  'metro-station',
  ...SACRED_ZONES,
]);

/**
 * Spatial street-ambience weights per zone: how loud the crowd murmur is relative to the quiet
 * baseline (1 = open street), plus river water. Louder only near stalls, crossings and markets.
 */
export interface ZoneAmbience {
  murmur: number;
  river: number;
}

const AMB_DEFAULT: ZoneAmbience = { murmur: 1, river: 0 };

export const ZONE_AMBIENCE: Readonly<Record<string, ZoneAmbience>> = Object.fromEntries([
  ...MARKETS.map((z) => [z, { murmur: 2.4, river: 0 }]),
  ...TRANSIT.map((z) => [z, { murmur: 2, river: 0 }]),
  ...RIVER.map((z) => [z, { murmur: 0.5, river: 1 }]),
  ...MAIDAN.map((z) => [z, { murmur: 0.45, river: 0 }]),
  ...PARKS.map((z) => [z, { murmur: 0.4, river: 0 }]),
  ...[...TEMPLES, ...QUIET_SACRED].map((z) => [z, { murmur: 0.25, river: 0 }]),
  ['river', { murmur: 0.5, river: 1 }],
  ['maidan', { murmur: 0.45, river: 0 }],
  ['park-street', { murmur: 1.5, river: 0 }],
  ['puja', { murmur: 1.8, river: 0 }],
  ['puja-pandals', { murmur: 1.8, river: 0 }],
  ['kumartuli', { murmur: 1.6, river: 0.2 }],
  ['coffee-house', { murmur: 1.8, river: 0 }],
  ['metro', { murmur: 1.5, river: 0 }],
  ['metro-station', { murmur: 1.5, river: 0 }],
  ['tram', { murmur: 1.2, river: 0 }],
]);

export const ambienceFor = (zone: string): ZoneAmbience => ZONE_AMBIENCE[zone] ?? AMB_DEFAULT;
