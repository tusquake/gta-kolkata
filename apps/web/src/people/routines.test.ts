import { describe, expect, it } from 'vitest';
import {
  acceptSpot,
  attractionAt,
  crowdScale,
  idleRate,
  isCommute,
  preferredDir,
  routineWeights,
  type Hotspot,
} from './routines';

describe('routineWeights', () => {
  it('stays within 0..1 for every kind and hour', () => {
    for (const k of ['station', 'office', 'tea', 'market', 'sweet', 'adda', 'home'] as const)
      for (let h = -3; h < 30; h += 0.25) {
        const w = routineWeights(h, k);
        expect(w).toBeGreaterThanOrEqual(0);
        expect(w).toBeLessThanOrEqual(1);
      }
  });
  it('sends people to the station and office in the morning', () => {
    expect(routineWeights(9, 'station')).toBeGreaterThan(routineWeights(14, 'station'));
    expect(routineWeights(8.5, 'office')).toBe(1);
    expect(routineWeights(23, 'office')).toBeLessThan(0.1);
  });
  it('prefers tea at midday, sweets and adda in the evening, home at night', () => {
    expect(routineWeights(12, 'tea')).toBe(1);
    expect(routineWeights(19.5, 'sweet')).toBe(1);
    expect(routineWeights(19.5, 'adda')).toBeGreaterThan(routineWeights(10, 'adda'));
    expect(routineWeights(23, 'home')).toBe(1);
    expect(routineWeights(12, 'home')).toBeLessThan(0.3);
  });
  it('wraps around midnight', () => {
    expect(routineWeights(25, 'home')).toBeCloseTo(routineWeights(1, 'home'));
  });
});

describe('crowdScale', () => {
  it('is quiet at night and full by day', () => {
    expect(crowdScale(2)).toBeLessThan(0.5);
    expect(crowdScale(12)).toBe(1);
    expect(crowdScale(22)).toBeLessThan(1);
    expect(crowdScale(22)).toBeGreaterThan(crowdScale(23.5));
  });
  it('never drops to zero', () => {
    for (let h = 0; h < 24; h += 0.5) expect(crowdScale(h)).toBeGreaterThanOrEqual(0.3);
  });
});

describe('attraction and choices', () => {
  const station: Hotspot = { x: 0, z: 0, kinds: ['station'] };
  const tea: Hotspot = { x: 100, z: 0, kinds: ['tea', 'adda'] };
  it('falls off with distance and ignores far hotspots', () => {
    const near = attractionAt(9, [station], 3, 0).value;
    const far = attractionAt(9, [station], 30, 0).value;
    expect(near).toBeGreaterThan(far);
    expect(attractionAt(9, [station], 60, 0)).toEqual({ value: 0, spot: null });
  });
  it('picks the strongest hotspot for the hour', () => {
    expect(attractionAt(9, [station, tea], 1, 0).spot).toBe(station);
    expect(attractionAt(12, [tea], 99, 0).spot).toBe(tea);
  });
  it('accepts more spots near attractions, and idles more near them', () => {
    expect(acceptSpot(1)).toBeGreaterThan(acceptSpot(0));
    expect(acceptSpot(0)).toBeGreaterThan(0);
    expect(acceptSpot(5)).toBeLessThanOrEqual(1);
    expect(idleRate(1)).toBeCloseTo(idleRate(0) * 4);
  });
  it('walks toward stations in the commute and away at night', () => {
    expect(isCommute(8)).toBe(true);
    expect(isCommute(14)).toBe(false);
    const t = { x: 1, z: 0 };
    expect(preferredDir(8, t, { x: -10, z: 0 }, { x: 0, z: 0 })).toBe(1);
    expect(preferredDir(8, t, { x: 10, z: 0 }, { x: 0, z: 0 })).toBe(-1);
    expect(preferredDir(23, t, { x: -10, z: 0 }, { x: 0, z: 0 })).toBe(-1);
    expect(preferredDir(8, t, { x: -10, z: 0 }, null)).toBe(0);
    expect(preferredDir(8, { x: 0, z: 1 }, { x: -10, z: 0 }, { x: 0, z: 0 })).toBe(0);
  });
});
