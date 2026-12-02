/**
 * The five seasons used by the game. The traditional Bengali calendar has SIX two-month ritu
 * (grishmo, borsha, shorot, hemonto, sheet, boshonto) that start around mid-month in the
 * Gregorian calendar. For gameplay we use five whole-month approximations:
 *
 *   boshonto (Spring)   Feb, Mar
 *   grishmo  (Summer)   Apr, May, Jun
 *   borsha   (Monsoon)  Jul, Aug
 *   shorot   (Autumn)   Sep, Oct   (Durga Puja season)
 *   sheet    (Winter)   Nov, Dec, Jan  (hemonto, late autumn, is folded into sheet)
 */
export type SeasonId = 'shorot' | 'borsha' | 'sheet' | 'grishmo' | 'boshonto';

export interface SeasonInfo {
  id: SeasonId;
  bengali: string;
  english: string;
  /** Gregorian months (1-12) covered by this approximation. */
  months: number[];
  /** Rough chance (0..1) that a given day is rainy, for weather systems that want a hint. */
  rainBias: number;
}

export const SEASONS: SeasonInfo[] = [
  { id: 'boshonto', bengali: 'বসন্ত', english: 'Spring', months: [2, 3], rainBias: 0.08 },
  { id: 'grishmo', bengali: 'গ্রীষ্ম', english: 'Summer', months: [4, 5, 6], rainBias: 0.2 },
  { id: 'borsha', bengali: 'বর্ষা', english: 'Monsoon', months: [7, 8], rainBias: 0.7 },
  { id: 'shorot', bengali: 'শরৎ', english: 'Autumn', months: [9, 10], rainBias: 0.25 },
  { id: 'sheet', bengali: 'শীত', english: 'Winter', months: [11, 12, 1], rainBias: 0.03 },
];

export const SEASON_BY_ID: Record<SeasonId, SeasonInfo> = Object.fromEntries(
  SEASONS.map((s) => [s.id, s]),
) as Record<SeasonId, SeasonInfo>;

export const DAYS_IN_YEAR = 365;
/** Non-leap year: the game never has a 29 February. */
export const MONTH_LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

export function seasonOfMonth(month: number): SeasonId {
  const m = ((Math.floor(month) - 1 + 12) % 12) + 1;
  const found = SEASONS.find((s) => s.months.includes(m));
  return found ? found.id : 'sheet';
}

/** 1-based day of year (1..365) for a month and day, clamping the day to the month length. */
export function dayOfYear(month: number, day: number): number {
  const m = Math.min(12, Math.max(1, Math.floor(month)));
  let doy = 0;
  for (let i = 0; i < m - 1; i++) doy += MONTH_LENGTHS[i] ?? 0;
  const len = MONTH_LENGTHS[m - 1] ?? 30;
  return doy + Math.min(len, Math.max(1, Math.floor(day)));
}

/** Inverse of {@link dayOfYear}. Day-of-year values wrap into 1..365. */
export function monthDay(doy: number): { month: number; day: number } {
  let rest = wrapDay(doy);
  for (let i = 0; i < 12; i++) {
    const len = MONTH_LENGTHS[i] ?? 30;
    if (rest <= len) return { month: i + 1, day: rest };
    rest -= len;
  }
  return { month: 12, day: 31 };
}

export function wrapDay(doy: number): number {
  return ((((Math.floor(doy) - 1) % DAYS_IN_YEAR) + DAYS_IN_YEAR) % DAYS_IN_YEAR) + 1;
}

export function seasonOfDay(doy: number): SeasonId {
  return seasonOfMonth(monthDay(doy).month);
}
