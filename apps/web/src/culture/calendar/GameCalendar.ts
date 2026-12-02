import { DAYS_IN_YEAR, dayOfYear, monthDay, seasonOfMonth, type SeasonId } from './seasons';
import {
  FestivalSchedule,
  festivalActivities,
  festivalDecor,
  type FestivalActivityId,
  type FestivalDates,
  type FestivalDecor,
  type FestivalId,
  type FestivalInfo,
  type PujaState,
} from './festivals';

export interface GameDate {
  year: number;
  /** 1..365 */
  dayOfYear: number;
  month: number;
  day: number;
  /** 0 <= hour < 24, fractional. */
  hour: number;
  season: SeasonId;
}

export interface CalendarOptions {
  /** Real minutes for one in-game 24 h day (default 12). */
  realMinutesPerDay?: number;
  startYear?: number;
  startMonth?: number;
  startDay?: number;
  startHour?: number;
  /** Overrides for movable festival dates. */
  festivalDates?: Partial<FestivalDates>;
}

/**
 * In-game clock + calendar. Pure: advance it with `update(dtSeconds)`; it never touches the DOM.
 * A fixed 365-day year (no leap day).
 */
export class GameCalendar {
  readonly schedule: FestivalSchedule;
  private realSecondsPerDay: number;
  /** Days elapsed since 1 Jan of `year0` 00:00, fractional. */
  private elapsed: number;
  private readonly year0: number;
  private pinned: FestivalId | null = null;

  constructor(opts: CalendarOptions = {}) {
    this.realSecondsPerDay = Math.max(1, (opts.realMinutesPerDay ?? 12) * 60);
    this.year0 = opts.startYear ?? 2026;
    const doy = dayOfYear(opts.startMonth ?? 10, opts.startDay ?? 1);
    this.elapsed = doy - 1 + clampHour(opts.startHour ?? 8) / 24;
    this.schedule = new FestivalSchedule(opts.festivalDates);
  }

  get realMinutesPerDay(): number {
    return this.realSecondsPerDay / 60;
  }

  setRealMinutesPerDay(minutes: number): void {
    if (Number.isFinite(minutes) && minutes > 0) this.realSecondsPerDay = minutes * 60;
  }

  /** Advances the clock by real seconds. */
  update(dtSeconds: number): void {
    if (dtSeconds > 0 && Number.isFinite(dtSeconds))
      this.elapsed += dtSeconds / this.realSecondsPerDay;
  }

  /** Current in-game date. */
  now(): GameDate {
    const whole = Math.floor(this.elapsed);
    const year = this.year0 + Math.floor(whole / DAYS_IN_YEAR);
    const doy = (whole % DAYS_IN_YEAR) + 1;
    const hour = (this.elapsed - whole) * 24;
    const { month, day } = monthDay(doy);
    return { year, dayOfYear: doy, month, day, hour, season: seasonOfMonth(month) };
  }

  setDate(month: number, day: number, hour?: number): void {
    const cur = this.now();
    const h = hour === undefined ? cur.hour : clampHour(hour);
    this.elapsed = (cur.year - this.year0) * DAYS_IN_YEAR + dayOfYear(month, day) - 1 + h / 24;
  }

  setHour(hour: number): void {
    const whole = Math.floor(this.elapsed);
    this.elapsed = whole + clampHour(hour) / 24;
  }

  /** Jumps forward by whole days (negative values are ignored). */
  advanceDays(days: number): void {
    if (days > 0) this.elapsed += Math.floor(days);
  }

  season(): SeasonId {
    return this.now().season;
  }

  // --- festivals -------------------------------------------------------------------------

  /** Festival currently pinned by the selector, if any. */
  get pinnedFestival(): FestivalId | null {
    return this.pinned;
  }

  /**
   * Festival selector: jumps the clock to the festival's first day at a sensible hour and pins
   * it so `activeFestival()` keeps reporting it until `clearFestival()`. `null` is clearFestival.
   */
  setFestival(id: FestivalId | null): void {
    if (id === null) {
      this.pinned = null;
      return;
    }
    const f = this.schedule.info(id);
    const hour = f.hours ? (f.hours[0] + f.hours[1]) / 2 : 10;
    const { month, day } = monthDay(f.startDay);
    this.setDate(month, day, hour);
    this.pinned = id;
  }

  clearFestival(): void {
    this.pinned = null;
  }

  /** Pinned festival if set, else the festival happening now by date. */
  activeFestival(): FestivalInfo | null {
    if (this.pinned) return this.schedule.info(this.pinned);
    return this.schedule.activeFestival(this.now());
  }

  upcoming(limit = 3): { festival: FestivalInfo; inDays: number }[] {
    return this.schedule.upcoming(this.now(), limit);
  }

  /** Durga Puja ritual state (null outside Shashthi..Dashami). */
  pujaState(): PujaState | null {
    return this.schedule.pujaState(this.now());
  }

  decor(): FestivalDecor {
    return festivalDecor(this.activeFestival()?.id ?? null);
  }

  activities(): FestivalActivityId[] {
    return festivalActivities(this.activeFestival()?.id ?? null);
  }

  /** Serializable clock state (for save games). */
  snapshot(): { elapsed: number } {
    return { elapsed: this.elapsed };
  }

  restore(s: unknown): void {
    if (typeof s === 'object' && s !== null && 'elapsed' in s) {
      const e = (s as { elapsed: unknown }).elapsed;
      if (typeof e === 'number' && Number.isFinite(e) && e >= 0) this.elapsed = e;
    }
  }
}

function clampHour(h: number): number {
  return Math.min(23.999, Math.max(0, Number.isFinite(h) ? h : 0));
}
