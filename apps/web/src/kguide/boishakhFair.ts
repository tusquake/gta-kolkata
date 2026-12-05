/**
 * Poila Boishakh fair (Bengali New Year, mid April): a fair on the Maidan lawns with stalls,
 * lanterns and folk performers, a halkhata shopping-discount day and a short mini-quest to find
 * five treats. Pure date logic and quest state; the world draws the fair.
 */
import type { Bilingual } from '../culture/types';
import type { Spot } from './pujaWeek';

export interface DateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
}

/** Fair days: 14 and 15 April (the new year falls on one of them). */
export const FAIR_MONTH = 4;
export const FAIR_DAYS: readonly number[] = [14, 15];
export const FAIR_FROM = 9;
export const FAIR_UNTIL = 22;
/** Halkhata: 15% off new-year shopping. */
export const HALKHATA_FACTOR = 0.85;
/** Centre of the fair ground (the southern lawns of the Maidan, beside the Victoria Memorial). */
export const FAIR_CENTER: Spot = { x: 210, z: 150 };
export const FAIR_HALF_WIDTH = 46;
export const TREAT_RADIUS = 3;
export const TREAT_REWARD_RUPEES = 300;
export const TREAT_REWARD_XP = 60;

export const isFairDay = (d: Pick<DateParts, 'month' | 'day'>): boolean =>
  d.month === FAIR_MONTH && FAIR_DAYS.includes(d.day);

export const fairOpen = (d: DateParts): boolean =>
  isFairDay(d) && d.hour >= FAIR_FROM && d.hour < FAIR_UNTIL;

/** Price multiplier for the shop on halkhata day (the whole of the fair days), else 1. */
export const halkhataFactor = (d: Pick<DateParts, 'month' | 'day'>): number =>
  isFairDay(d) ? HALKHATA_FACTOR : 1;

export interface Treat {
  id: string;
  name: Bilingual;
  at: Spot;
}

const t = (id: string, bn: string, en: string, dx: number, dz: number): Treat => ({
  id,
  name: { bn, en },
  at: { x: FAIR_CENTER.x + dx, z: FAIR_CENTER.z + dz },
});

/** Five treats set along the stall row. */
export const TREATS: readonly Treat[] = [
  t('jilipi', 'জিলিপি', 'Jilipi', -36, 0),
  t('pantua', 'পান্তুয়া', 'Pantua', -18, 4),
  t('sandesh', 'সন্দেশ', 'Sandesh', 0, 0),
  t('nimki', 'নিমকি', 'Nimki', 18, 4),
  t('jhalmuri', 'ঝালমুড়ি', 'Jhalmuri', 36, 0),
];

/** Stall layout for the world: positions along two rows, with a colour index. */
export function stallLayout(): { x: number; z: number; row: number; color: number }[] {
  const out: { x: number; z: number; row: number; color: number }[] = [];
  for (let i = 0; i < 10; i++) {
    const x = FAIR_CENTER.x - FAIR_HALF_WIDTH + 4 + i * ((FAIR_HALF_WIDTH * 2 - 8) / 9);
    out.push({ x, z: FAIR_CENTER.z + 9, row: 0, color: i % 5 });
    out.push({ x, z: FAIR_CENTER.z - 9, row: 1, color: (i + 2) % 5 });
  }
  return out;
}

/** Where the folk performers (baul singers and a dhaki group) play. */
export const PERFORMERS: readonly { at: Spot; name: Bilingual }[] = [
  {
    at: { x: FAIR_CENTER.x - 10, z: FAIR_CENTER.z - 2 },
    name: { bn: 'বাউল গান', en: 'Baul singers' },
  },
  {
    at: { x: FAIR_CENTER.x + 12, z: FAIR_CENTER.z + 1 },
    name: { bn: 'ঢাকি', en: 'Dhaki drummers' },
  },
];

export interface FairSave {
  year: number;
  collected: string[];
  rewarded: boolean;
}

export class FairQuest {
  year = -1;
  private readonly got = new Set<string>();
  rewarded = false;

  /** Starts a fresh quest when the year changes. */
  syncYear(year: number): void {
    if (year === this.year) return;
    this.year = year;
    this.got.clear();
    this.rewarded = false;
  }

  get collected(): number {
    return this.got.size;
  }

  get total(): number {
    return TREATS.length;
  }

  get complete(): boolean {
    return this.got.size >= TREATS.length;
  }

  has(id: string): boolean {
    return this.got.has(id);
  }

  /** Treat within reach of (x, z) that has not been collected yet. */
  treatAt(x: number, z: number): Treat | null {
    for (const tr of TREATS) {
      if (!this.got.has(tr.id) && Math.hypot(tr.at.x - x, tr.at.z - z) <= TREAT_RADIUS) return tr;
    }
    return null;
  }

  collect(id: string): boolean {
    if (this.got.has(id) || !TREATS.some((x) => x.id === id)) return false;
    this.got.add(id);
    return true;
  }

  /** Claims the reward once when complete. */
  claim(): boolean {
    if (!this.complete || this.rewarded) return false;
    this.rewarded = true;
    return true;
  }

  nearest(x: number, z: number): Treat | null {
    let best: Treat | null = null;
    let bd = Infinity;
    for (const tr of TREATS) {
      if (this.got.has(tr.id)) continue;
      const d = Math.hypot(tr.at.x - x, tr.at.z - z);
      if (d < bd) {
        bd = d;
        best = tr;
      }
    }
    return best;
  }

  toJSON(): FairSave {
    return { year: this.year, collected: [...this.got], rewarded: this.rewarded };
  }

  restore(raw: unknown): void {
    if (typeof raw !== 'object' || raw === null) return;
    const r = raw as Partial<FairSave>;
    if (typeof r.year !== 'number' || !Number.isFinite(r.year)) return;
    this.year = r.year;
    this.got.clear();
    if (Array.isArray(r.collected))
      for (const id of r.collected)
        if (typeof id === 'string' && TREATS.some((x) => x.id === id)) this.got.add(id);
    this.rewarded = r.rewarded === true;
  }
}
