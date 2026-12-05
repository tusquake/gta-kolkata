/** Postcard captions: pure helpers that pick a Bengali + English line from the place and the hour. */

export interface Bilingual {
  bengali: string;
  english: string;
}

export const TIME_WORDS: { from: number; to: number; word: Bilingual }[] = [
  { from: 4, to: 6, word: { bengali: 'ভোর', english: 'Dawn' } },
  { from: 6, to: 11, word: { bengali: 'সকাল', english: 'Morning' } },
  { from: 11, to: 15, word: { bengali: 'দুপুর', english: 'Afternoon' } },
  { from: 15, to: 17.5, word: { bengali: 'বিকেল', english: 'Late afternoon' } },
  { from: 17.5, to: 19.5, word: { bengali: 'সন্ধ্যা', english: 'Evening' } },
];
const NIGHT: Bilingual = { bengali: 'রাত', english: 'Night' };

/** Part of the day for an hour (any number; wraps into 0..24). */
export function timeOfDayWord(hour: number): Bilingual {
  const h = Number.isFinite(hour) ? ((hour % 24) + 24) % 24 : 12;
  return TIME_WORDS.find((t) => h >= t.from && h < t.to)?.word ?? NIGHT;
}

export interface CaptionInput {
  hour: number;
  /** Landmark in front of the lens, if any. */
  landmark?: Bilingual | null;
  /** A neighbourhood pandal club nearby, if any (used when no landmark). */
  pandal?: Bilingual | null;
  /** Fallback place, e.g. a district name. */
  place?: Bilingual | null;
}

export const FALLBACK_PLACE: Bilingual = { bengali: 'কলকাতা', english: 'Kolkata' };

export interface Caption extends Bilingual {
  /** The mixed one-liner, e.g. "Victoria Memorial · সন্ধ্যা". */
  mixed: string;
}

/** Landmark > pandal > place > Kolkata, plus the part of the day, in Bengali, English and mixed. */
export function pickCaption(input: CaptionInput): Caption {
  const place = input.landmark ?? input.pandal ?? input.place ?? FALLBACK_PLACE;
  const t = timeOfDayWord(input.hour);
  return {
    bengali: `${place.bengali} · ${t.bengali}`,
    english: `${place.english} · ${t.english}`,
    mixed: `${place.english} · ${t.bengali}`,
  };
}
