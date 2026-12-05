import { describe, expect, it } from 'vitest';
import { dayOfYear } from '../culture/calendar/seasons';
import { clockText, programmeNow, pujaDay, pujaIntensityAt, pujaWeek } from './pujaWeek';

const at = (m: number, d: number, hour = 12) => ({ dayOfYear: dayOfYear(m, d), hour });

describe('pujaDay', () => {
  it('is null outside the five days', () => {
    expect(pujaDay(at(10, 15))).toBeNull();
    expect(pujaDay(at(10, 21))).toBeNull();
    expect(pujaDay(at(3, 1))).toBeNull();
  });
  it('maps Oct 16..20 to Shashthi..Dashami', () => {
    const days = [16, 17, 18, 19, 20].map((d) => pujaDay(at(10, d))?.day);
    expect(days).toEqual(['shashthi', 'saptami', 'ashtami', 'navami', 'dashami']);
  });
  it('gives each day its signature item', () => {
    const ids = (d: number) => pujaDay(at(10, d))!.items.map((i) => i.id);
    expect(ids(16)).toContain('bodhon');
    expect(ids(17)).toContain('kola-bou-snan');
    expect(ids(18)).toEqual(expect.arrayContaining(['anjali', 'sandhi-puja']));
    expect(ids(19)).toContain('dhunuchi');
    expect(ids(20)).toEqual(expect.arrayContaining(['sindur-khela', 'bisarjan']));
  });
  it('has bilingual text and sane hours everywhere', () => {
    for (const w of pujaWeek()) {
      expect(w.name.bn).toMatch(/[ঀ-৿]/);
      expect(w.summary.bn).toMatch(/[ঀ-৿]/);
      for (const i of w.items) {
        expect(i.title.bn).toMatch(/[ঀ-৿]/);
        expect(i.from).toBeLessThan(i.to);
        expect(i.from).toBeGreaterThanOrEqual(0);
        expect(i.to).toBeLessThanOrEqual(24);
      }
    }
  });
  it('peaks on Ashtami', () => {
    const w = pujaWeek();
    const max = Math.max(...w.map((d) => d.intensity.crowd));
    expect(w[2]!.intensity.crowd).toBe(max);
    expect(w[2]!.intensity.lights).toBe(1);
  });
});

describe('programmeNow', () => {
  const info = pujaDay(at(10, 20))!;
  it('lists items on now and the next one', () => {
    const r = programmeNow(info, 10);
    expect(r.now.map((i) => i.id)).toContain('sindur-khela');
    expect(r.next?.id).toBe('bisarjan');
    expect(programmeNow(info, 18).now.map((i) => i.id)).toContain('bisarjan');
    expect(programmeNow(info, 21).next).toBeNull();
  });
});

describe('intensity', () => {
  it('is dim lights by day, full at night and zero outside Puja', () => {
    const info = pujaDay(at(10, 18))!;
    expect(pujaIntensityAt(info, 12).lights).toBeLessThan(pujaIntensityAt(info, 20).lights);
    expect(pujaIntensityAt(null, 20)).toEqual({ lights: 0, crowd: 1 });
    expect(pujaIntensityAt(info, 3).crowd).toBeLessThan(pujaIntensityAt(info, 20).crowd);
  });
  it('formats the clock', () => {
    expect(clockText(17.5)).toBe('17:30');
    expect(clockText(6)).toBe('06:00');
  });
});
