import { describe, expect, it } from 'vitest';
import { computeSkyState, DayClock, formatHour, sunDirection } from './timeOfDay';

describe('sunDirection', () => {
  it('rises in the east, peaks at noon, sets in the west', () => {
    expect(sunDirection(6)[0]).toBeGreaterThan(0.9);
    expect(sunDirection(12)[1]).toBeGreaterThan(0.9);
    expect(sunDirection(18)[0]).toBeLessThan(-0.9);
  });
  it('returns unit vectors', () => {
    for (const h of [0, 5, 9, 14, 20]) expect(Math.hypot(...sunDirection(h))).toBeCloseTo(1);
  });
});

describe('computeSkyState', () => {
  it('is bright by day and dark with stars at night', () => {
    const noon = computeSkyState(12);
    const night = computeSkyState(0);
    expect(noon.sunIntensity).toBeGreaterThan(2);
    expect(noon.starAlpha).toBe(0);
    expect(night.sunIntensity).toBe(0);
    expect(night.moonIntensity).toBeGreaterThan(0);
    expect(night.starAlpha).toBe(1);
  });
  it('changes smoothly (no jumps between neighbouring minutes)', () => {
    for (let h = 0; h < 24; h += 1 / 60) {
      const a = computeSkyState(h);
      const b = computeSkyState(h + 1 / 60);
      expect(Math.abs(a.sunIntensity - b.sunIntensity)).toBeLessThan(0.1);
      expect(Math.abs(a.fogColor[0] - b.fogColor[0])).toBeLessThan(0.05);
    }
  });
});

describe('DayClock', () => {
  it('wraps past midnight and below zero', () => {
    const c = new DayClock(23.5, 1);
    c.advance(1);
    expect(c.hour).toBeCloseTo(0.5);
    c.set(-1);
    expect(c.hour).toBe(23);
  });
  it('formats hours', () => {
    expect(formatHour(7.5)).toBe('07:30');
    expect(formatHour(23.99)).toBe('23:59');
  });
});
