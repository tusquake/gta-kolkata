/**
 * The game-event vocabulary. Game systems call `MissionRunner.fire(<event string>)`; mission steps
 * of kind 'event' (and `failEvents`) match those strings exactly. Always build strings with the
 * helpers below so the vocabulary stays in one place (see docs/STORY.md for the full table).
 */

/** Player took a photo of a landmark (landmark id from world/landmarkIds.ts). */
export const photoEvent = (landmarkId: string): string => `photo:${landmarkId}`;
/** Player ate/drank a food (food id from culture/food/foods.ts). */
export const ateEvent = (foodId: string): string => `ate:${foodId}`;
/** Player collected the nth pandal stamp (1-based). */
export const stampEvent = (n: number): string => `stamp:pandal-${n}`;
/** Player won a mini-game (id of the MiniGame, e.g. 'carrom', 'cha-phuchka'). */
export const minigameWinEvent = (miniGameId: string): string => `minigame:${miniGameId}:win`;
/** Metro train arrived at a station (id from metro/metroData.ts). */
export const metroArriveEvent = (stationId: string): string => `metro:arrive:${stationId}`;
/** Ferry arrived at a place: 'howrah', 'princep-ghat' or 'mullick-ghat'. */
export const ferryArriveEvent = (place: string): string => `ferry:arrive:${place}`;
/** Player entered a place of interest (landmark id) and "visited" it (optional extra to goto steps). */
export const visitEvent = (landmarkId: string): string => `visit:${landmarkId}`;
/** Player finished a dialogue with a story character (story NPC id). */
export const talkEvent = (npcId: string): string => `talk:${npcId}`;
/** Cargo or goods handed over: 'idol', 'flowers', 'sweets', 'fish', 'books', 'invitation-1'... */
export const deliveredEvent = (what: string): string => `delivered:${what}`;
/** A shop purchase: 'saree', 'panjabi', 'shawl'... */
export const boughtEvent = (item: string): string => `bought:${item}`;
/** The player chose something in a story choice (e.g. choiceEvent('mishti', 'sandesh')). */
export const choiceEvent = (topic: string, option: string): string => `choice:${topic}:${option}`;
/** Tram: 'board' when the player gets on, 'ticket' per ticket punched as conductor. */
export const tramEvent = (what: 'board' | 'ticket' | 'alight'): string => `tram:${what}`;
/** Bus: 'fare' per fare collected. */
export const busFareEvent = (): string => 'bus:fare';
/** The police caught the player (BUSTED). Fired by CombatHub; a running mission fails. */
export const bustedEvent = (): string => 'player:busted';
/** The player's health hit zero (WASTED). Fired by CombatHub; a running mission fails. */
export const wastedEvent = (): string => 'player:wasted';
/** Cargo broke (fragile cargo hit something hard). Used in `failEvents`. */
export const FRAGILE_BROKEN = 'fragile:broken';

/** Mini-game ids assumed from minigames/*.ts (each class's `id`). */
export const MINIGAME_IDS = [
  'bus-conductor',
  'carrom',
  'cha-phuchka',
  'cricket',
  'dhunuchi',
  'football',
  'haggle',
  'hilsa',
  'kite',
  'ludo',
] as const;

export const FERRY_PLACES = ['howrah', 'princep-ghat', 'mullick-ghat'] as const;

const SLUG = '[a-z0-9]+(?:-[a-z0-9]+)*';
const PATTERNS: RegExp[] = [
  new RegExp(`^photo:${SLUG}$`),
  new RegExp(`^ate:${SLUG}$`),
  /^stamp:pandal-[1-9][0-9]*$/,
  new RegExp(`^minigame:${SLUG}:win$`),
  new RegExp(`^metro:arrive:${SLUG}$`),
  new RegExp(`^ferry:arrive:${SLUG}$`),
  new RegExp(`^visit:${SLUG}$`),
  new RegExp(`^talk:${SLUG}$`),
  new RegExp(`^delivered:${SLUG}$`),
  new RegExp(`^bought:${SLUG}$`),
  new RegExp(`^choice:${SLUG}:${SLUG}$`),
  /^tram:(board|ticket|alight)$/,
  /^bus:fare$/,
  /^fragile:broken$/,
  /^player:(busted|wasted)$/,
];

/** True when the string matches one of the vocabulary shapes above. */
export const isKnownEvent = (event: string): boolean => PATTERNS.some((p) => p.test(event));
