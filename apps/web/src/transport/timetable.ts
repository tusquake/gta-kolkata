/**
 * TR02: timetables (headways by hour), "next in N min" labels and stop announcement lines.
 * Pure functions; the hub feeds them the clock and the live vehicle positions.
 */
import type { PlaceName } from './busRoute';

export type TransitMode = 'tram' | 'bus';

/** Minutes between vehicles: frequent at rush hour, sparse late at night. */
export function headwayMinutes(hour: number, mode: TransitMode): number {
  const h = ((hour % 24) + 24) % 24;
  const rush = (h >= 8 && h < 11) || (h >= 17 && h < 20);
  const day = h >= 6 && h < 23;
  const late = h >= 23 || h < 5;
  if (mode === 'tram') return rush ? 6 : late ? 30 : day ? 10 : 20;
  return rush ? 4 : late ? 25 : day ? 7 : 15;
}

/** Seconds a vehicle waits at a stop: sparse hours wait longer so the gaps between arrivals grow. */
export function dwellSeconds(hour: number, mode: TransitMode): number {
  const w = headwayMinutes(hour, mode) * (mode === 'tram' ? 1 : 1.4);
  return Math.round(Math.min(24, Math.max(5, w)));
}

/** Minutes until the next scheduled departure for a stop whose phase is `offset` minutes. */
export function nextScheduled(clockMinutes: number, headway: number, offset = 0): number {
  const h = Math.max(1, headway);
  const t = (((clockMinutes - offset) % h) + h) % h;
  return t === 0 ? 0 : h - t;
}

/** Whole minutes to show (rounded up, at least 1 unless it is here). */
export function etaMinutes(seconds: number): number {
  if (!(seconds > 3)) return 0;
  return Math.max(1, Math.ceil(seconds / 60));
}

/**
 * Seconds for a tram that shuttles between `lo` and `hi` to reach `stopX`, from `x` heading `dir`,
 * moving at `speed` m/s (dwell time at the ends is ignored).
 */
export function pingPongEta(
  x: number,
  dir: 1 | -1,
  stopX: number,
  lo: number,
  hi: number,
  speed: number,
): number {
  const ahead = (stopX - x) * dir;
  let dist: number;
  if (ahead >= 0) dist = ahead;
  else {
    const end = dir === 1 ? hi : lo;
    dist = Math.abs(end - x) + Math.abs(end - stopX);
  }
  return dist / Math.max(0.5, speed);
}

/** Estimate from vehicle position: seconds to cover `distance` metres at a cruise speed. */
export const travelSeconds = (distance: number, speed: number): number =>
  Math.max(0, distance) / Math.max(1, speed);

/** Bilingual "next in N min" text. */
export function etaLabel(minutes: number | null, mode: TransitMode): { bn: string; en: string } {
  const noun = mode === 'tram' ? { bn: 'ট্রাম', en: 'tram' } : { bn: 'বাস', en: 'bus' };
  if (minutes === null) return { bn: `${noun.bn}: সময়সূচি নেই`, en: `No ${noun.en} due` };
  if (minutes <= 0) return { bn: `${noun.bn} এখন এসেছে`, en: `${cap(noun.en)} is here` };
  return { bn: `পরের ${noun.bn} ${minutes} মিনিটে`, en: `Next ${noun.en} in ${minutes} min` };
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export type AnnouncementKind = 'arrive' | 'next' | 'tram-arrive';

export interface AnnouncementText {
  bengaliScript: string;
  romanised: string;
  hindiScript: string;
  hindiRomanised: string;
  englishMeaning: string;
}

/** The spoken-style stop announcement (Bengali and Hindi) for a place. */
export function announcement(kind: AnnouncementKind, place: PlaceName): AnnouncementText {
  if (kind === 'next') {
    return {
      bengaliScript: `পরের স্টপ ${place.bn}।`,
      romanised: `Porer stop ${place.bnRoman}.`,
      hindiScript: `अगला स्टॉप ${place.hi}।`,
      hindiRomanised: `Agla stop ${place.hiRoman}.`,
      englishMeaning: `Next stop: ${place.en}.`,
    };
  }
  if (kind === 'tram-arrive') {
    return {
      bengaliScript: `${place.bn} স্টপ। ট্রামে উঠুন, সাবধানে।`,
      romanised: `${place.bnRoman} stop. Trame uthun, shabdhane.`,
      hindiScript: `${place.hi} स्टॉप। ट्राम में चढ़िए, सावधानी से।`,
      hindiRomanised: `${place.hiRoman} stop. Tram mein chadhiye, savdhani se.`,
      englishMeaning: `${place.en} stop. Board the tram, carefully.`,
    };
  }
  return {
    bengaliScript: `${place.bn}! ${place.bn}! নামবেন যাঁরা, নেমে পড়ুন।`,
    romanised: `${place.bnRoman}! ${place.bnRoman}! Namben jara, neme porun.`,
    hindiScript: `${place.hi}! ${place.hi}! उतरने वाले उतर जाइए।`,
    hindiRomanised: `${place.hiRoman}! ${place.hiRoman}! Utarne wale utar jaiye.`,
    englishMeaning: `${place.en}! ${place.en}! Those getting off, please get off.`,
  };
}

/** Tram stops (x along Park Street) with names in the three scripts. */
export const TRAM_PLACES: readonly PlaceName[] = [
  {
    bn: 'ময়দান',
    bnRoman: 'Moydan',
    hi: 'मैदान',
    hiRoman: 'Maidan',
    en: 'Maidan',
  },
  {
    bn: 'পার্ক স্ট্রিট মোড়',
    bnRoman: 'Park Street Mor',
    hi: 'पार्क स्ट्रीट मोड़',
    hiRoman: 'Park Street Mod',
    en: 'Park Street Crossing',
  },
  {
    bn: 'সায়েন্স সিটি রোড',
    bnRoman: 'Science City Road',
    hi: 'साइंस सिटी रोड',
    hiRoman: 'Science City Road',
    en: 'Science City Road',
  },
];
