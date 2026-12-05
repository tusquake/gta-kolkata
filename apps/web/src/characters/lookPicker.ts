/**
 * CR05 Crowd variety (pure): picks a plausible everyday Look for a passer-by given the clock hour,
 * the neighbourhood and whether it is a school day. No three.js code lives here, so it is cheap to
 * test; CharacterModel.random builds the figure from the result. Clothing is everyday and
 * respectful: school uniforms at school hours, office wear on the commute, elders with white hair,
 * a stoop and a walking stick, and the regional dress of the city (saree, salwar, dhuti, lungi,
 * Sikh turban, skullcap, Nepali dhaka topi). Only head-cap meshes are added, so the draw calls
 * per figure stay flat.
 */
import type { Look } from './characterModel';

export const LOOK_KURTA = [
  0x2f8f9d, 0xd9a441, 0xb5483a, 0x5a7d3a, 0xe8e2d0, 0x6a4c93, 0x3a5f9e, 0xcf6a87,
];
export const LOOK_SKIN = [0xb87c52, 0x9c6540, 0xc99568, 0x7a4e30, 0xd4a574, 0x8a5a3a];
const SAREE = [0xc4162a, 0x1f6f8b, 0xe0a31a, 0x2e7d32, 0x8e24aa, 0xf4efe0, 0xe65100];
const MUTED_SAREE = [0x4a5d7a, 0x6b5a45, 0x7a3b4a, 0x2f5d50, 0x55506b];
const HAIR = [0x15110e, 0x1d1713, 0x2a1d14, 0x3a2a1c];
const WHITE_HAIR = [0xe8e8e8, 0xdcdcdc, 0xbdbdbd];
const TURBAN = [0x1f3a7a, 0xe8e2d0, 0x2e7d32, 0x8e1b1b, 0xe0a31a];
const DHAKA = [0xc4162a, 0x2a5fa8, 0xe0a31a, 0x2e7d32];
const TROUSERS = [0x2b2b33, 0x3a4660, 0x6b5a45, 0x1d2a44];
const ACCENT = [0xf4efe0, 0xc4162a, 0x1f6f8b, 0x2e7d32, 0x3a3a8a];

export type LookKind =
  | 'saree'
  | 'salwar'
  | 'shirt-f'
  | 'kurta'
  | 'shirt'
  | 'tshirt'
  | 'lungi'
  | 'dhuti'
  | 'office-m'
  | 'office-f'
  | 'school'
  | 'elder-m'
  | 'elder-f'
  | 'sikh'
  | 'skullcap'
  | 'dhaka-topi';

export interface PickedLook {
  kind: LookKind;
  /** A complete Look (top, bottom and skin included) ready for `new CharacterModel` / applyLook. */
  look: Look;
}

export interface LookContext {
  hour: number;
  /** Neighbourhood id (a landmark id, or 'streets'). */
  zone?: string;
  /** School uniforms only appear on weekdays. */
  weekday?: boolean;
}

export type ZoneKind = 'commute' | 'leisure' | 'market' | 'plain';

/** Rough character of a neighbourhood from its landmark id. */
export function zoneKind(zone = 'streets'): ZoneKind {
  if (/station|crossing|writers|post-office|high-court|town-hall/.test(zone)) return 'commute';
  if (/ghat|park|sarobar|banyan|rowing|zoo/.test(zone)) return 'leisure';
  if (/market|chinatown|kumartuli/.test(zone)) return 'market';
  return 'plain';
}

const between = (h: number, a: number, b: number) => h >= a && h < b;

/** Relative weights of the special groups at an hour (exposed for tests). */
export function groupWeights(ctx: LookContext): { school: number; office: number; elder: number } {
  const h = ((ctx.hour % 24) + 24) % 24;
  const zk = zoneKind(ctx.zone);
  const weekday = ctx.weekday ?? true;
  const school = weekday && (between(h, 7, 10) || between(h, 14.5, 17.5)) ? 16 : 0;
  let office =
    between(h, 8, 11) || between(h, 17, 20)
      ? 16
      : between(h, 11, 17)
        ? 6
        : between(h, 20, 22)
          ? 3
          : 0.5;
  if (!weekday) office *= 0.3;
  if (zk === 'commute') office *= 1.6;
  let elder = between(h, 5, 8) ? 13 : h >= 21 || h < 5 ? 2 : 7;
  if (zk === 'leisure') elder += 6;
  return { school, office, elder };
}

type Gender = 'm' | 'f' | 'a';
interface Opt {
  kind: LookKind;
  w: number;
  g: Gender;
}

function options(ctx: LookContext): Opt[] {
  const { school, office, elder } = groupWeights(ctx);
  const zk = zoneKind(ctx.zone);
  const market = zk === 'market' ? 1.6 : 1;
  const leisure = zk === 'leisure' ? 4 : 0;
  return [
    { kind: 'saree', w: 55, g: 'f' },
    { kind: 'salwar', w: 18, g: 'f' },
    { kind: 'shirt-f', w: 8, g: 'f' },
    { kind: 'kurta', w: 28, g: 'm' },
    { kind: 'shirt', w: 28, g: 'm' },
    { kind: 'tshirt', w: 9, g: 'a' },
    { kind: 'lungi', w: 10 * (market > 1 ? 1.2 : 1), g: 'm' },
    { kind: 'dhuti', w: 9 + leisure, g: 'm' },
    { kind: 'office-m', w: office, g: 'm' },
    { kind: 'office-f', w: office, g: 'f' },
    { kind: 'school', w: school, g: 'a' },
    { kind: 'elder-m', w: elder, g: 'm' },
    { kind: 'elder-f', w: elder, g: 'f' },
    { kind: 'sikh', w: 2.2 * market, g: 'm' },
    { kind: 'skullcap', w: 3 * market, g: 'm' },
    { kind: 'dhaka-topi', w: 2 * market, g: 'm' },
  ];
}

/** Probability of each kind at an hour and place (for tests and tuning). */
export function kindWeights(ctx: LookContext, female: boolean): Partial<Record<LookKind, number>> {
  const out: Partial<Record<LookKind, number>> = {};
  for (const o of options(ctx)) if (o.g === 'a' || o.g === (female ? 'f' : 'm')) out[o.kind] = o.w;
  return out;
}

export function pickLook(
  rng: () => number = Math.random,
  hour = 12,
  zone = 'streets',
  weekday = true,
): PickedLook {
  const pick = <T>(a: readonly T[]) => a[Math.floor(rng() * a.length)]!;
  const female = rng() < 0.48;
  const pool = options({ hour, zone, weekday }).filter(
    (o) => o.w > 0 && (o.g === 'a' || o.g === (female ? 'f' : 'm')),
  );
  let r = rng() * pool.reduce((s, o) => s + o.w, 0);
  let kind = pool[pool.length - 1]!.kind;
  for (const o of pool) {
    r -= o.w;
    if (r < 0) {
      kind = o.kind;
      break;
    }
  }
  const look: Look = {
    style: 'shirt',
    top: pick(LOOK_KURTA),
    bottom: pick(TROUSERS),
    skin: pick(LOOK_SKIN),
    accent: pick(ACCENT),
    hair: female ? pick(['bun', 'long', 'long', 'short'] as const) : 'short',
    hairColor: pick(HAIR),
    female,
    beard: false,
    height: (female ? 0.94 : 1) * (0.94 + rng() * 0.12),
    build: 0.9 + rng() * 0.22,
    accessory: pick(['none', 'none', 'none', 'tiffin', 'bag', 'newspaper'] as const),
  };
  const maleHair = () => pick(['short', 'short', 'short', 'bald', 'cap', 'topi'] as const);
  switch (kind) {
    case 'saree':
      Object.assign(look, { style: 'saree', top: pick(SAREE) });
      break;
    case 'salwar':
      Object.assign(look, {
        style: 'kurta',
        bottom: pick([0xf0ebdd, 0x2f5d50, 0x3a3a8a, 0x7a3b4a]),
      });
      break;
    case 'shirt-f':
      Object.assign(look, { style: pick(['shirt', 'tshirt'] as const) });
      break;
    case 'kurta':
      Object.assign(look, { style: 'kurta', bottom: pick([0xf0ebdd, 0x2b2b33, 0x5a4a3a]) });
      look.hair = maleHair();
      look.beard = look.hair !== 'bald' && rng() < 0.22;
      break;
    case 'shirt':
    case 'tshirt':
      look.style = kind;
      look.hair = maleHair();
      look.beard = look.hair !== 'bald' && rng() < 0.2;
      break;
    case 'lungi':
      Object.assign(look, { style: 'lungi', bottom: pick([0xf0ebdd, 0x5a4a3a]) });
      look.hair = maleHair();
      look.beard = look.hair !== 'bald' && rng() < 0.3;
      break;
    case 'dhuti':
      Object.assign(look, { style: 'dhuti', top: 0xf1ecdc });
      look.hair = maleHair();
      break;
    case 'office-m':
      Object.assign(look, {
        style: 'shirt',
        top: pick([0xe8e2d0, 0xcfd9e8, 0xb8c7d9, 0xf1ecdc]),
        bottom: pick([0x1d2a44, 0x2b2b33]),
        accessory: pick(['bag', 'bag', 'newspaper'] as const),
      });
      look.hair = pick(['short', 'short', 'bald'] as const);
      break;
    case 'office-f':
      if (rng() < 0.55) Object.assign(look, { style: 'saree', top: pick(MUTED_SAREE) });
      else Object.assign(look, { style: 'shirt', top: pick([0xe8e2d0, 0xcfd9e8, 0xf1ecdc]) });
      look.accessory = 'bag';
      break;
    case 'school': {
      Object.assign(look, {
        style: 'uniform',
        top: 0xf4f4f0,
        bottom: 0x1d2a5a,
        accent: 0x1d2a5a,
        hair: female ? 'long' : 'short',
        height: 0.72 + rng() * 0.1,
        build: 0.85,
        accessory: 'bag',
        beard: false,
      });
      break;
    }
    case 'elder-m': {
      const st = pick(['kurta', 'dhuti', 'lungi', 'shirt'] as const);
      Object.assign(look, {
        style: st,
        top: st === 'dhuti' ? 0xf1ecdc : pick([0xe8e2d0, 0xf1ecdc, 0x6b5a45, 0x3a5f9e]),
        hair: pick(['short', 'bald'] as const),
        hairColor: pick(WHITE_HAIR),
        beard: rng() < 0.4,
        height: 0.93 + rng() * 0.05,
        accessory: 'none',
        cane: true,
        stoop: 0.2 + rng() * 0.12,
      });
      break;
    }
    case 'elder-f':
      Object.assign(look, {
        style: 'saree',
        top: pick([0xf4efe0, 0xdcd6c4, 0x7a8aa8, 0x8a7a6a]),
        hair: 'bun',
        hairColor: pick(WHITE_HAIR),
        height: 0.88 + rng() * 0.05,
        accessory: 'none',
        cane: rng() < 0.7,
        stoop: 0.2 + rng() * 0.12,
      });
      break;
    case 'sikh':
      Object.assign(look, {
        style: pick(['shirt', 'kurta'] as const),
        hair: 'turban',
        hairColor: pick(TURBAN),
        beard: rng() < 0.8,
        height: 1.02 + rng() * 0.06,
      });
      break;
    case 'skullcap':
      Object.assign(look, {
        style: 'kurta',
        top: pick([0xf1ecdc, 0xe8e2d0, 0xcfe0d8, 0xd9d2bf]),
        bottom: pick([0xf0ebdd, 0x2b2b33]),
        hair: 'skullcap',
        hairColor: 0xf4efe0,
        beard: rng() < 0.6,
      });
      break;
    case 'dhaka-topi':
      Object.assign(look, {
        style: pick(['shirt', 'kurta'] as const),
        hair: 'dhaka',
        hairColor: pick(DHAKA),
      });
      break;
  }
  return { kind, look };
}

/**
 * The part of the day the crowd is dressed for: 0 night, 1 early morning, 2 morning rush and
 * school start, 3 midday, 4 school out, 5 evening commute. People are re-dressed when it changes.
 */
export function crowdBand(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 5 && h < 7) return 1;
  if (h >= 7 && h < 11) return 2;
  if (h >= 11 && h < 14.5) return 3;
  if (h >= 14.5 && h < 17.5) return 4;
  if (h >= 17.5 && h < 21) return 5;
  return 0;
}

/** The game calendar has no weekdays, so a seven-day week is derived: days 5 and 6 are the rest. */
export function isSchoolDay(dayOfYear: number): boolean {
  return ((Math.floor(dayOfYear) % 7) + 7) % 7 < 5;
}
