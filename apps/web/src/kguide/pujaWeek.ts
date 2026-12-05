/**
 * Durga Puja week, day by day (Shashthi to Dashami). Pure data and functions: the Kolkata Guide
 * panel lists what is on now and where to go, and the world scales its lights and crowd by the
 * day's intensity. Everything is celebratory and kept general.
 */
import {
  DURGA_PUJA_DAYS,
  FestivalSchedule,
  type DateLike,
  type DurgaPujaDay,
} from '../culture/calendar/festivals';
import type { Bilingual } from '../culture/types';
import { SITES } from '../world/constants';

export interface Spot {
  x: number;
  z: number;
}

export interface ProgrammeItem {
  id: string;
  /** Start and end hour (0..24). */
  from: number;
  to: number;
  title: Bilingual;
  where: Bilingual;
  at: Spot;
}

export interface PujaIntensity {
  /** 0..1 string lights and decoration. */
  lights: number;
  /** Pedestrian crowd multiplier (1 = ordinary day). */
  crowd: number;
}

export interface PujaDayInfo {
  day: DurgaPujaDay;
  dayIndex: number;
  name: Bilingual;
  summary: Bilingual;
  items: ProgrammeItem[];
  intensity: PujaIntensity;
}

export const PANDAL_DISTRICT: Spot = { x: SITES.pandal.x, z: SITES.pandal.z };
/** Where idols are carried for Bisarjan, and where Kola Bou bathes (Princep Ghat on the Hooghly). */
export const RIVER_GHAT: Spot = { x: SITES.princep.x, z: SITES.princep.z };

const PANDAL_WHERE: Bilingual = { en: 'Puja pandal district', bn: 'পুজো প্যান্ডেল পাড়া' };
const GHAT_WHERE: Bilingual = { en: 'Princep Ghat on the river', bn: 'নদীর ধারে প্রিন্সেপ ঘাট' };

const hop = (): ProgrammeItem => ({
  id: 'pandal-hopping',
  from: 10,
  to: 24,
  title: {
    en: 'Pandal hopping with family and friends',
    bn: 'পরিবার-বন্ধুদের সঙ্গে প্যান্ডেল হপিং',
  },
  where: PANDAL_WHERE,
  at: PANDAL_DISTRICT,
});

const item = (
  id: string,
  from: number,
  to: number,
  en: string,
  bn: string,
  ghat = false,
): ProgrammeItem => ({
  id,
  from,
  to,
  title: { en, bn },
  where: ghat ? GHAT_WHERE : PANDAL_WHERE,
  at: ghat ? RIVER_GHAT : PANDAL_DISTRICT,
});

const NAMES: Record<DurgaPujaDay, Bilingual> = {
  shashthi: { en: 'Shashthi', bn: 'ষষ্ঠী' },
  saptami: { en: 'Saptami', bn: 'সপ্তমী' },
  ashtami: { en: 'Ashtami', bn: 'অষ্টমী' },
  navami: { en: 'Navami', bn: 'নবমী' },
  dashami: { en: 'Dashami', bn: 'দশমী' },
};

const SUMMARY: Record<DurgaPujaDay, Bilingual> = {
  shashthi: {
    en: 'The Goddess arrives: the bodhon ritual wakes her and the idol is unveiled.',
    bn: 'দেবীর আগমন: বোধনে দেবীকে জাগানো হয় আর প্রতিমার আবরণ উন্মোচন হয়।',
  },
  saptami: {
    en: 'The Kola Bou is bathed in the river at dawn and the pujo begins in earnest.',
    bn: 'ভোরে নদীতে কলাবউ স্নান, আর পুজো পুরোদমে শুরু।',
  },
  ashtami: {
    en: 'The big day: morning anjali, and the sandhi puja late at night.',
    bn: 'সবচেয়ে বড় দিন: সকালে অঞ্জলি, গভীর রাতে সন্ধিপুজো।',
  },
  navami: {
    en: 'Bhog, and an evening of dhak and dhunuchi dance.',
    bn: 'ভোগ, আর সন্ধ্যায় ঢাক-ধুনুচির নাচ।',
  },
  dashami: {
    en: 'Sindur khela in the morning, and the idols are carried to the river in the evening.',
    bn: 'সকালে সিঁদুর খেলা, সন্ধ্যায় প্রতিমা নিয়ে নদীর ঘাটে যাত্রা।',
  },
};

const ITEMS: Record<DurgaPujaDay, () => ProgrammeItem[]> = {
  shashthi: () => [
    item(
      'bodhon',
      16.5,
      21,
      'Bodhon and the unveiling of the idol',
      'বোধন ও প্রতিমার আবরণ উন্মোচন',
    ),
    hop(),
  ],
  saptami: () => [
    item('kola-bou-snan', 6, 9.5, 'Kola Bou snan at the river', 'নদীতে কলাবউ স্নান', true),
    item(
      'bhog-saptami',
      12,
      15,
      'Bhog: khichuri, labra and payesh',
      'ভোগ: খিচুড়ি, লাবড়া ও পায়েস',
    ),
    hop(),
  ],
  ashtami: () => [
    item('anjali', 8, 11.5, 'Pushpanjali: offering flowers', 'পুষ্পাঞ্জলি'),
    item('sandhi-puja', 22.5, 24, 'Sandhi puja by lamplight', 'প্রদীপের আলোয় সন্ধিপুজো'),
    hop(),
  ],
  navami: () => [
    item('bhog-navami', 12, 15, 'Navami bhog', 'নবমীর ভোগ'),
    item('dhunuchi', 18, 22, 'Dhunuchi dance to the dhak', 'ঢাকের তালে ধুনুচি নাচ'),
    hop(),
  ],
  dashami: () => [
    item('sindur-khela', 9, 14, 'Sindur khela: red powder and sweets', 'সিঁদুর খেলা'),
    item(
      'bisarjan',
      17,
      20.5,
      'Bisarjan: the idol is carried to the river',
      'বিসর্জন: প্রতিমা নিয়ে নদীর ঘাটে যাত্রা',
      true,
    ),
    hop(),
  ],
};

const INTENSITY: Record<DurgaPujaDay, PujaIntensity> = {
  shashthi: { lights: 0.6, crowd: 1.3 },
  saptami: { lights: 0.8, crowd: 1.6 },
  ashtami: { lights: 1, crowd: 2.2 },
  navami: { lights: 0.95, crowd: 2 },
  dashami: { lights: 0.75, crowd: 1.5 },
};

const SCHEDULE = new FestivalSchedule();

/** The programme for the Puja day that `date` falls on, or null outside Shashthi..Dashami. */
export function pujaDay(date: DateLike, schedule: FestivalSchedule = SCHEDULE): PujaDayInfo | null {
  const st = schedule.pujaState(date);
  if (!st) return null;
  return {
    day: st.day,
    dayIndex: st.dayIndex,
    name: NAMES[st.day],
    summary: SUMMARY[st.day],
    items: ITEMS[st.day](),
    intensity: INTENSITY[st.day],
  };
}

/** Programme for a given day id (for listing the whole week). */
export function pujaWeek(): PujaDayInfo[] {
  return DURGA_PUJA_DAYS.map((day, dayIndex) => ({
    day,
    dayIndex,
    name: NAMES[day],
    summary: SUMMARY[day],
    items: ITEMS[day](),
    intensity: INTENSITY[day],
  }));
}

export function isNight(hour: number): boolean {
  return hour >= 17.5 || hour < 5;
}

/** Items on at this hour, plus the next one later today (generic pandal hopping never "next"). */
export function programmeNow(
  info: PujaDayInfo,
  hour: number,
): { now: ProgrammeItem[]; next: ProgrammeItem | null } {
  const now = info.items.filter((i) => hour >= i.from && hour < i.to);
  const later = info.items
    .filter((i) => i.from > hour && i.id !== 'pandal-hopping')
    .sort((a, b) => a.from - b.from);
  return { now, next: later[0] ?? null };
}

/** Light level and crowd for this hour: lights glow fully after dusk, softly by day. */
export function pujaIntensityAt(info: PujaDayInfo | null, hour: number): PujaIntensity {
  if (!info) return { lights: 0, crowd: 1 };
  const base = info.intensity;
  return {
    lights: isNight(hour) ? base.lights : base.lights * 0.35,
    crowd: hour >= 9 && hour < 23.5 ? base.crowd : 1 + (base.crowd - 1) * 0.3,
  };
}

/** "17:30" style clock text for an hour. */
export function clockText(hour: number): string {
  const h = Math.floor(hour) % 24;
  const m = Math.round((hour - Math.floor(hour)) * 60) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
