import { dayOfYear, monthDay, wrapDay, DAYS_IN_YEAR } from './seasons';

export type FestivalId =
  | 'new-year'
  | 'saraswati-puja'
  | 'boi-mela'
  | 'eid'
  | 'iftar-nights'
  | 'poila-boishakh'
  | 'rabindra-jayanti'
  | 'rath-yatra'
  | 'vishwakarma-puja'
  | 'mahalaya'
  | 'durga-puja'
  | 'kali-puja'
  | 'bhai-phonta'
  | 'christmas';

export interface MonthDay {
  month: number;
  day: number;
}

/**
 * Movable dates. The lunar festivals shift every year, so the defaults are plausible dates
 * (approximately the 2026 dates) and every one can be overridden via `new FestivalSchedule(...)`.
 */
export interface FestivalDates {
  /** Rath Yatra, normally Jun-Jul. */
  rathYatra: MonthDay;
  /** Eid al-Fitr (day after Ramadan). */
  eid: MonthDay;
  /** First evening of Ramadan; iftar nights run for `iftarDays` days. */
  ramadanStart: MonthDay;
  iftarDays: number;
  /** Shashthi, the first of the five Durga Puja days (Shashthi..Dashami). */
  durgaShashthi: MonthDay;
  /** Mahalaya falls this many days before Shashthi (6 in most years, i.e. the new-moon day). */
  mahalayaDaysBeforeShashthi: number;
  /** Kali Puja / Diwali night. */
  kaliPuja: MonthDay;
  /** Bhai Phonta falls this many days after Kali Puja. */
  bhaiPhontaDaysAfterKaliPuja: number;
  saraswatiPuja: MonthDay;
  boiMelaStart: MonthDay;
  boiMelaDays: number;
}

export const DEFAULT_FESTIVAL_DATES: FestivalDates = {
  rathYatra: { month: 7, day: 16 },
  eid: { month: 3, day: 21 },
  ramadanStart: { month: 2, day: 19 },
  iftarDays: 29,
  durgaShashthi: { month: 10, day: 16 },
  mahalayaDaysBeforeShashthi: 6,
  kaliPuja: { month: 11, day: 8 },
  bhaiPhontaDaysAfterKaliPuja: 3,
  saraswatiPuja: { month: 1, day: 23 },
  boiMelaStart: { month: 1, day: 28 },
  boiMelaDays: 12,
};

export interface FestivalInfo {
  id: FestivalId;
  bengali: string;
  english: string;
  /** First day (1..365). */
  startDay: number;
  /** Number of consecutive days. */
  days: number;
  /** If set, the festival is only "active" while hour is in [from, to). */
  hours?: [number, number];
}

/** Minimal date shape the schedule needs. */
export interface DateLike {
  dayOfYear: number;
  hour: number;
}

export const DURGA_PUJA_DAYS = ['shashthi', 'saptami', 'ashtami', 'navami', 'dashami'] as const;
export type DurgaPujaDay = (typeof DURGA_PUJA_DAYS)[number];
export type PujaPhase =
  | 'pandal-hopping'
  | 'bodhon'
  | 'anjali'
  | 'bhog'
  | 'dhunuchi-aarti'
  | 'sindoor-khela'
  | 'bisarjan';

export interface PujaState {
  dayIndex: number;
  day: DurgaPujaDay;
  phase: PujaPhase;
}

export class FestivalSchedule {
  readonly dates: FestivalDates;
  readonly festivals: FestivalInfo[];

  constructor(overrides: Partial<FestivalDates> = {}) {
    this.dates = { ...DEFAULT_FESTIVAL_DATES, ...overrides };
    const d = this.dates;
    const at = (m: MonthDay): number => dayOfYear(m.month, m.day);
    const shashthi = at(d.durgaShashthi);
    const kali = at(d.kaliPuja);
    this.festivals = [
      {
        id: 'new-year',
        bengali: 'নববর্ষ (ইংরেজি নতুন বছর)',
        english: 'New Year',
        startDay: dayOfYear(12, 31),
        days: 2,
      },
      {
        id: 'saraswati-puja',
        bengali: 'সরস্বতী পুজো',
        english: 'Saraswati Puja',
        startDay: at(d.saraswatiPuja),
        days: 1,
      },
      {
        id: 'boi-mela',
        bengali: 'বইমেলা',
        english: 'Kolkata Boi Mela (Book Fair)',
        startDay: at(d.boiMelaStart),
        days: d.boiMelaDays,
      },
      {
        id: 'iftar-nights',
        bengali: 'ইফতারের রাত',
        english: 'Iftar Nights',
        startDay: at(d.ramadanStart),
        days: d.iftarDays,
        hours: [17.5, 21.5],
      },
      { id: 'eid', bengali: 'ঈদ', english: 'Eid', startDay: at(d.eid), days: 1 },
      {
        id: 'poila-boishakh',
        bengali: 'পয়লা বৈশাখ',
        english: 'Poila Boishakh',
        startDay: dayOfYear(4, 15),
        days: 1,
      },
      {
        id: 'rabindra-jayanti',
        bengali: 'রবীন্দ্র জয়ন্তী',
        english: 'Rabindra Jayanti',
        startDay: dayOfYear(5, 9),
        days: 1,
      },
      {
        id: 'rath-yatra',
        bengali: 'রথযাত্রা',
        english: 'Rath Yatra',
        startDay: at(d.rathYatra),
        days: 1,
      },
      {
        id: 'vishwakarma-puja',
        bengali: 'বিশ্বকর্মা পুজো',
        english: 'Vishwakarma Puja',
        startDay: dayOfYear(9, 17),
        days: 1,
      },
      {
        id: 'mahalaya',
        bengali: 'মহালয়া',
        english: 'Mahalaya',
        startDay: wrapDay(shashthi - d.mahalayaDaysBeforeShashthi),
        days: 1,
        hours: [3, 7],
      },
      {
        id: 'durga-puja',
        bengali: 'দুর্গাপুজো',
        english: 'Durga Puja',
        startDay: shashthi,
        days: 5,
      },
      {
        id: 'kali-puja',
        bengali: 'কালীপুজো ও দীপাবলি',
        english: 'Kali Puja and Diwali',
        startDay: kali,
        days: 1,
      },
      {
        id: 'bhai-phonta',
        bengali: 'ভাইফোঁটা',
        english: 'Bhai Phonta',
        startDay: wrapDay(kali + d.bhaiPhontaDaysAfterKaliPuja),
        days: 1,
      },
      {
        id: 'christmas',
        bengali: 'বড়দিন',
        english: 'Christmas',
        startDay: dayOfYear(12, 20),
        days: 6,
      },
    ];
  }

  info(id: FestivalId): FestivalInfo {
    const f = this.festivals.find((x) => x.id === id);
    if (!f) throw new Error(`Unknown festival ${id}`);
    return f;
  }

  /** Days since the festival's first day (0-based) if `doy` falls inside it, else -1. */
  private offsetInto(f: FestivalInfo, doy: number): number {
    const off = (wrapDay(doy) - f.startDay + DAYS_IN_YEAR) % DAYS_IN_YEAR;
    return off < f.days ? off : -1;
  }

  /** Every festival active at this date and hour, in schedule priority order. */
  activeFestivals(date: DateLike): FestivalInfo[] {
    const out = this.festivals.filter((f) => {
      if (this.offsetInto(f, date.dayOfYear) < 0) return false;
      if (f.hours && (date.hour < f.hours[0] || date.hour >= f.hours[1])) return false;
      return true;
    });
    // Big festivals first so a single "active festival" is the most prominent one.
    const priority: FestivalId[] = ['durga-puja', 'mahalaya', 'kali-puja', 'poila-boishakh', 'eid'];
    return out.sort((a, b) => rank(priority, a.id) - rank(priority, b.id));
  }

  /** The most prominent active festival, or null. */
  activeFestival(date: DateLike): FestivalInfo | null {
    return this.activeFestivals(date)[0] ?? null;
  }

  /** Festivals sorted by days until they begin (0 = happening today), next `limit`. */
  upcoming(date: DateLike, limit = 3): { festival: FestivalInfo; inDays: number }[] {
    const list = this.festivals.map((festival) => {
      const inside = this.offsetInto(festival, date.dayOfYear) >= 0;
      const inDays = inside
        ? 0
        : (festival.startDay - wrapDay(date.dayOfYear) + DAYS_IN_YEAR) % DAYS_IN_YEAR;
      return { festival, inDays };
    });
    return list.sort((a, b) => a.inDays - b.inDays).slice(0, limit);
  }

  /** Durga Puja day and ritual phase at this date, or null outside the five days. */
  pujaState(date: DateLike): PujaState | null {
    const f = this.info('durga-puja');
    const dayIndex = this.offsetInto(f, date.dayOfYear);
    if (dayIndex < 0) return null;
    const day = DURGA_PUJA_DAYS[dayIndex] ?? 'shashthi';
    return { dayIndex, day, phase: pujaPhase(dayIndex, date.hour) };
  }

  /** Month/day of a festival's first day (for display). */
  startMonthDay(id: FestivalId): MonthDay {
    return monthDay(this.info(id).startDay);
  }
}

function rank(priority: FestivalId[], id: FestivalId): number {
  const i = priority.indexOf(id);
  return i < 0 ? priority.length : i;
}

/**
 * Ritual phase by day index (0 = Shashthi .. 4 = Dashami) and hour:
 * Shashthi evening bodhon; Saptami-Navami morning anjali, afternoon bhog, evening dhunuchi aarti;
 * Dashami late morning sindoor khela and evening bisarjan; otherwise pandal hopping.
 */
export function pujaPhase(dayIndex: number, hour: number): PujaPhase {
  if (dayIndex <= 0) return hour >= 17 ? 'bodhon' : 'pandal-hopping';
  if (dayIndex >= 4) {
    if (hour >= 9 && hour < 15) return 'sindoor-khela';
    if (hour >= 17) return 'bisarjan';
    return 'pandal-hopping';
  }
  if (hour >= 6 && hour < 12) return 'anjali';
  if (hour >= 12 && hour < 16) return 'bhog';
  if (hour >= 18 && hour < 22) return 'dhunuchi-aarti';
  return 'pandal-hopping';
}

// ---------------------------------------------------------------------------------------------
// Decoration and activities (data for other systems to consume)

export interface FestivalDecor {
  /** Fairy/string lights on streets and buildings. */
  lights: boolean;
  /** Puja pandals (temporary themed structures). */
  pandals: boolean;
  /** Kites in the sky. */
  kites: boolean;
  /** Bunting and flags. */
  flags: boolean;
  flowers: boolean;
  /** Clay lamps (diyas) and candles. */
  diyas: boolean;
  fireworks: boolean;
  christmasTrees: boolean;
  bookStalls: boolean;
  /** Alpona (rice-paste floor art). */
  alpona: boolean;
  /** Multiplier for pedestrian density near festival spots. */
  crowd: number;
  /** Ambient soundscape id for the audio engine. */
  sound: 'none' | 'dhak' | 'mahalaya-radio' | 'carols' | 'crackers' | 'street-evening' | 'chimes';
  /** Suggested accent colours (CSS hex) for lights and banners. */
  palette: string[];
}

const NO_DECOR: FestivalDecor = {
  lights: false,
  pandals: false,
  kites: false,
  flags: false,
  flowers: false,
  diyas: false,
  fireworks: false,
  christmasTrees: false,
  bookStalls: false,
  alpona: false,
  crowd: 1,
  sound: 'none',
  palette: [],
};

const d = (p: Partial<FestivalDecor>): FestivalDecor => ({ ...NO_DECOR, ...p });

const DECOR: Record<FestivalId, FestivalDecor> = {
  'new-year': d({
    lights: true,
    fireworks: true,
    crowd: 1.5,
    sound: 'crackers',
    palette: ['#ffd54a', '#ffffff', '#ff6f61'],
  }),
  'saraswati-puja': d({
    flowers: true,
    alpona: true,
    flags: true,
    crowd: 1.2,
    sound: 'chimes',
    palette: ['#ffd600', '#ffffff'],
  }),
  'boi-mela': d({
    bookStalls: true,
    flags: true,
    crowd: 1.6,
    sound: 'street-evening',
    palette: ['#8d6e63', '#ffcc80'],
  }),
  'iftar-nights': d({
    lights: true,
    crowd: 1.4,
    sound: 'street-evening',
    palette: ['#ffd180', '#a5d6a7'],
  }),
  eid: d({ lights: true, flowers: true, crowd: 1.4, palette: ['#ffffff', '#81c784'] }),
  'poila-boishakh': d({
    flags: true,
    flowers: true,
    alpona: true,
    crowd: 1.4,
    sound: 'street-evening',
    palette: ['#e53935', '#ffffff'],
  }),
  'rabindra-jayanti': d({
    flowers: true,
    flags: true,
    crowd: 1.1,
    palette: ['#fff59d', '#ffffff'],
  }),
  'rath-yatra': d({
    flags: true,
    flowers: true,
    crowd: 1.5,
    sound: 'chimes',
    palette: ['#ffb300', '#e53935'],
  }),
  'vishwakarma-puja': d({
    kites: true,
    flags: true,
    crowd: 1.1,
    palette: ['#29b6f6', '#ff7043', '#ffee58'],
  }),
  mahalaya: d({
    lights: false,
    flowers: true,
    crowd: 0.6,
    sound: 'mahalaya-radio',
    palette: ['#ffe0b2'],
  }),
  'durga-puja': d({
    lights: true,
    pandals: true,
    flags: true,
    flowers: true,
    alpona: true,
    crowd: 2.5,
    sound: 'dhak',
    palette: ['#e53935', '#ffffff', '#ffc107'],
  }),
  'kali-puja': d({
    lights: true,
    diyas: true,
    fireworks: true,
    flowers: true,
    crowd: 1.6,
    sound: 'crackers',
    palette: ['#ff9800', '#ffeb3b'],
  }),
  'bhai-phonta': d({ flowers: true, alpona: true, crowd: 1.0, palette: ['#ffcc80', '#ffffff'] }),
  christmas: d({
    lights: true,
    christmasTrees: true,
    crowd: 1.8,
    sound: 'carols',
    palette: ['#e53935', '#43a047', '#ffd54f'],
  }),
};

export function festivalDecor(festival: FestivalId | null): FestivalDecor {
  return festival
    ? { ...DECOR[festival], palette: [...DECOR[festival].palette] }
    : { ...NO_DECOR, palette: [] };
}

export type FestivalActivityId =
  | 'pandal-parikrama'
  | 'dhak-listening'
  | 'anjali'
  | 'bhog-queue'
  | 'dhunuchi-dance'
  | 'sindoor-khela'
  | 'bisarjan-procession'
  | 'mahalaya-listening'
  | 'kite-flying'
  | 'diya-lighting'
  | 'cracker-watching'
  | 'rath-pulling'
  | 'alpona-making'
  | 'halkhata-sweets'
  | 'bhai-phonta-sweets'
  | 'park-street-stroll'
  | 'carol-listening'
  | 'book-browsing'
  | 'poetry-recital'
  | 'saraswati-anjali'
  | 'iftar-street-food'
  | 'eid-feast'
  | 'countdown-party';

const ACTIVITIES: Record<FestivalId, FestivalActivityId[]> = {
  'new-year': ['countdown-party', 'cracker-watching', 'park-street-stroll'],
  'saraswati-puja': ['saraswati-anjali', 'alpona-making', 'book-browsing'],
  'boi-mela': ['book-browsing', 'poetry-recital'],
  'iftar-nights': ['iftar-street-food'],
  eid: ['eid-feast'],
  'poila-boishakh': ['halkhata-sweets', 'alpona-making', 'dhak-listening'],
  'rabindra-jayanti': ['poetry-recital'],
  'rath-yatra': ['rath-pulling'],
  'vishwakarma-puja': ['kite-flying'],
  mahalaya: ['mahalaya-listening'],
  'durga-puja': [
    'pandal-parikrama',
    'dhak-listening',
    'anjali',
    'bhog-queue',
    'dhunuchi-dance',
    'sindoor-khela',
    'bisarjan-procession',
  ],
  'kali-puja': ['diya-lighting', 'cracker-watching'],
  'bhai-phonta': ['bhai-phonta-sweets'],
  christmas: ['park-street-stroll', 'carol-listening'],
};

export function festivalActivities(festival: FestivalId | null): FestivalActivityId[] {
  return festival ? [...ACTIVITIES[festival]] : [];
}

/** Activities for a Durga Puja ritual phase (what is happening right now). */
export function pujaPhaseActivities(phase: PujaPhase): FestivalActivityId[] {
  switch (phase) {
    case 'bodhon':
      return ['dhak-listening', 'pandal-parikrama'];
    case 'anjali':
      return ['anjali', 'dhak-listening'];
    case 'bhog':
      return ['bhog-queue'];
    case 'dhunuchi-aarti':
      return ['dhunuchi-dance', 'dhak-listening'];
    case 'sindoor-khela':
      return ['sindoor-khela'];
    case 'bisarjan':
      return ['bisarjan-procession', 'dhak-listening'];
    default:
      return ['pandal-parikrama'];
  }
}

export const ALL_FESTIVAL_IDS: FestivalId[] = Object.keys(DECOR) as FestivalId[];
