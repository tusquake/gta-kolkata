import { describe, expect, it } from 'vitest';
import { GameCalendar } from './GameCalendar';
import { FestivalSchedule, festivalActivities, festivalDecor, pujaPhase } from './festivals';
import { SEASONS, dayOfYear, monthDay, seasonOfDay, seasonOfMonth, wrapDay } from './seasons';

describe('date math', () => {
  it('round-trips month/day and day-of-year', () => {
    for (let d = 1; d <= 365; d++) {
      const { month, day } = monthDay(d);
      expect(dayOfYear(month, day)).toBe(d);
    }
    expect(dayOfYear(1, 1)).toBe(1);
    expect(dayOfYear(12, 31)).toBe(365);
    expect(dayOfYear(3, 1)).toBe(60);
  });
  it('wraps days', () => {
    expect(wrapDay(366)).toBe(1);
    expect(wrapDay(0)).toBe(365);
  });
  it('advances in-game time at 12 real minutes per day', () => {
    const cal = new GameCalendar({ startMonth: 1, startDay: 1, startHour: 0 });
    cal.update(6 * 60);
    expect(cal.now().hour).toBeCloseTo(12, 5);
    cal.update(6 * 60);
    expect(cal.now()).toMatchObject({ dayOfYear: 2, month: 1, day: 2 });
    expect(cal.now().hour).toBeCloseTo(0, 5);
  });
  it('is configurable and rolls over the year', () => {
    const cal = new GameCalendar({
      realMinutesPerDay: 1,
      startMonth: 12,
      startDay: 31,
      startHour: 23,
    });
    cal.update(60);
    const d = cal.now();
    expect(d).toMatchObject({ year: 2027, month: 1, day: 1 });
    cal.setRealMinutesPerDay(2);
    expect(cal.realMinutesPerDay).toBe(2);
  });
  it('setDate and setHour', () => {
    const cal = new GameCalendar();
    cal.setDate(4, 15, 9);
    expect(cal.now()).toMatchObject({ month: 4, day: 15 });
    expect(cal.now().hour).toBeCloseTo(9, 5);
    cal.setHour(21);
    expect(cal.now().hour).toBeCloseTo(21, 5);
  });
  it('snapshot restore ignores junk', () => {
    const cal = new GameCalendar();
    const s = cal.snapshot();
    cal.restore({ elapsed: 'x' });
    expect(cal.snapshot()).toEqual(s);
    cal.restore({ elapsed: 100.5 });
    expect(cal.snapshot().elapsed).toBe(100.5);
  });
});

describe('seasons', () => {
  it('covers every month exactly once with Bengali names', () => {
    const months = SEASONS.flatMap((s) => s.months).sort((a, b) => a - b);
    expect(months).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(SEASONS.map((s) => s.id).sort()).toEqual(
      ['borsha', 'grishmo', 'boshonto', 'sheet', 'shorot'].sort(),
    );
    for (const s of SEASONS) expect(s.bengali).toMatch(/[ঀ-৿]/);
  });
  it('maps months', () => {
    expect(seasonOfMonth(2)).toBe('boshonto');
    expect(seasonOfMonth(5)).toBe('grishmo');
    expect(seasonOfMonth(7)).toBe('borsha');
    expect(seasonOfMonth(10)).toBe('shorot');
    expect(seasonOfMonth(12)).toBe('sheet');
    expect(seasonOfMonth(1)).toBe('sheet');
    expect(seasonOfDay(dayOfYear(9, 17))).toBe('shorot');
  });
});

describe('festival detection', () => {
  const sch = new FestivalSchedule();
  const at = (month: number, day: number, hour = 12) => ({
    dayOfYear: dayOfYear(month, day),
    hour,
  });
  it('finds fixed festivals', () => {
    expect(sch.activeFestival(at(4, 15))?.id).toBe('poila-boishakh');
    expect(sch.activeFestival(at(9, 17))?.id).toBe('vishwakarma-puja');
    expect(sch.activeFestival(at(5, 9))?.id).toBe('rabindra-jayanti');
    expect(sch.activeFestival(at(12, 24))?.id).toBe('christmas');
    expect(sch.activeFestival(at(6, 1))).toBeNull();
  });
  it('wraps New Year across the year end', () => {
    expect(sch.activeFestival(at(12, 31))?.id).toBe('new-year');
    expect(sch.activeFestival(at(1, 1))?.id).toBe('new-year');
    expect(sch.activeFestival(at(1, 2))).toBeNull();
  });
  it('restricts by hour (Mahalaya pre-dawn, iftar evening)', () => {
    const mahalaya = sch.info('mahalaya').startDay;
    const { month, day } = monthDay(mahalaya);
    expect(sch.activeFestival(at(month, day, 4.5))?.id).toBe('mahalaya');
    expect(sch.activeFestival(at(month, day, 12))).toBeNull();
    expect(sch.activeFestival(at(3, 1, 12))).toBeNull();
    expect(sch.activeFestival(at(3, 1, 19))?.id).toBe('iftar-nights');
  });
  it('Mahalaya is about a week before Shashthi', () => {
    const gap = sch.info('durga-puja').startDay - sch.info('mahalaya').startDay;
    expect(gap).toBeGreaterThanOrEqual(5);
    expect(gap).toBeLessThanOrEqual(8);
  });
  it('movable festivals follow configured dates', () => {
    const s2 = new FestivalSchedule({
      rathYatra: { month: 6, day: 20 },
      eid: { month: 4, day: 10 },
    });
    expect(s2.activeFestival(at(6, 20))?.id).toBe('rath-yatra');
    expect(s2.activeFestival(at(7, 16))).toBeNull();
    expect(s2.activeFestival(at(4, 10))?.id).toBe('eid');
  });
  it('lists upcoming festivals in order', () => {
    const up = sch.upcoming(at(4, 10), 3);
    expect(up[0]?.festival.id).toBe('poila-boishakh');
    expect(up[0]?.inDays).toBe(5);
    expect(up[1]?.festival.id).toBe('rabindra-jayanti');
    expect(sch.upcoming(at(4, 15), 1)[0]).toMatchObject({ inDays: 0 });
    expect(sch.upcoming(at(12, 22), 1)[0]?.festival.id).toBe('christmas');
  });
  it('every festival has Bengali text, decor and activities', () => {
    for (const f of sch.festivals) {
      expect(f.bengali).toMatch(/[ঀ-৿]/);
      expect(festivalActivities(f.id).length).toBeGreaterThan(0);
      expect(festivalDecor(f.id).palette.length).toBeGreaterThan(0);
    }
    expect(festivalDecor(null).lights).toBe(false);
    expect(festivalDecor('durga-puja')).toMatchObject({ pandals: true, lights: true });
    expect(festivalDecor('vishwakarma-puja').kites).toBe(true);
    expect(festivalActivities('durga-puja')).toContain('pandal-parikrama');
  });
});

describe('Durga Puja phases', () => {
  it('has exactly five days from Shashthi', () => {
    const sch = new FestivalSchedule();
    const start = sch.info('durga-puja').startDay;
    expect(sch.pujaState({ dayOfYear: start - 1, hour: 12 })).toBeNull();
    expect(sch.pujaState({ dayOfYear: start, hour: 12 })?.day).toBe('shashthi');
    expect(sch.pujaState({ dayOfYear: start + 4, hour: 12 })?.day).toBe('dashami');
    expect(sch.pujaState({ dayOfYear: start + 5, hour: 12 })).toBeNull();
  });
  it('maps ritual phases by hour', () => {
    expect(pujaPhase(0, 18)).toBe('bodhon');
    expect(pujaPhase(0, 10)).toBe('pandal-hopping');
    expect(pujaPhase(2, 8)).toBe('anjali');
    expect(pujaPhase(2, 13)).toBe('bhog');
    expect(pujaPhase(2, 20)).toBe('dhunuchi-aarti');
    expect(pujaPhase(4, 11)).toBe('sindoor-khela');
    expect(pujaPhase(4, 19)).toBe('bisarjan');
  });
});

describe('festival selector', () => {
  it('jumps to and pins the festival', () => {
    const cal = new GameCalendar({ startMonth: 2, startDay: 1 });
    cal.setFestival('vishwakarma-puja');
    expect(cal.now()).toMatchObject({ month: 9, day: 17 });
    expect(cal.activeFestival()?.id).toBe('vishwakarma-puja');
    expect(cal.decor().kites).toBe(true);
    cal.advanceDays(10);
    expect(cal.activeFestival()?.id).toBe('vishwakarma-puja'); // still pinned
    cal.clearFestival();
    expect(cal.activeFestival()).toBeNull();
  });
  it('puja selector lands inside the five days', () => {
    const cal = new GameCalendar();
    cal.setFestival('durga-puja');
    expect(cal.pujaState()?.day).toBe('shashthi');
    cal.setFestival('mahalaya');
    expect(cal.now().hour).toBeGreaterThanOrEqual(3);
    expect(cal.now().hour).toBeLessThan(7);
  });
});
