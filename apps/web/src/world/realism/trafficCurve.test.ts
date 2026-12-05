import { describe, expect, it } from 'vitest';
import {
  activeCars,
  honkCooldown,
  honkDelay,
  jamLevel,
  jamSpeedFactor,
  jamSpeedMultiplier,
  jamWave,
  rushLevel,
  trafficDensity,
} from './trafficCurve';

describe('traffic curve', () => {
  it('peaks in the two rush windows', () => {
    for (const h of [8.5, 9.5, 10.5, 17, 18.5, 20]) expect(rushLevel(h)).toBe(1);
    expect(rushLevel(13)).toBe(0);
    expect(rushLevel(3)).toBe(0);
  });
  it('density: busy rush, quiet night, in between by day', () => {
    expect(trafficDensity(9.5)).toBeGreaterThan(trafficDensity(13));
    expect(trafficDensity(18)).toBeGreaterThan(trafficDensity(13));
    expect(trafficDensity(13)).toBeGreaterThan(trafficDensity(3));
    expect(trafficDensity(3)).toBeCloseTo(0.25, 2);
    for (let h = 0; h < 24; h += 0.25) {
      expect(trafficDensity(h)).toBeGreaterThanOrEqual(0.25 - 1e-9);
      expect(trafficDensity(h)).toBeLessThanOrEqual(1.25 + 1e-9);
    }
  });
  it('density is continuous (no jumps larger than 0.1 per 6 minutes)', () => {
    for (let h = 0; h < 24; h += 0.1) {
      expect(Math.abs(trafficDensity(h + 0.1) - trafficDensity(h))).toBeLessThan(0.1);
    }
  });
  it('jams slow traffic and make horns frequent', () => {
    expect(jamLevel(9.5)).toBe(1);
    expect(jamSpeedFactor(1)).toBeLessThan(jamSpeedFactor(0));
    expect(jamSpeedFactor(0)).toBe(1);
    expect(honkDelay(1)).toBeLessThan(honkDelay(0));
    expect(honkCooldown(1, 0.5)).toBeLessThan(honkCooldown(0, 0.5));
  });
  it('the stop-and-go wave never speeds cars up and never stops them dead', () => {
    expect(jamSpeedMultiplier(0, 10, 3)).toBe(1);
    let lo = 1;
    for (let s = 0; s < 400; s += 5) {
      const m = jamSpeedMultiplier(1, s, 12);
      lo = Math.min(lo, m);
      expect(m).toBeLessThanOrEqual(1);
      expect(m).toBeGreaterThan(0.1);
      expect(jamWave(s, 12)).toBeGreaterThanOrEqual(0);
    }
    expect(lo).toBeLessThan(0.4);
  });
  it('activeCars scales with the curve and keeps a minimum', () => {
    expect(activeCars(24, 9.5)).toBe(24);
    expect(activeCars(24, 3)).toBeLessThan(activeCars(24, 13));
    expect(activeCars(24, 3)).toBeGreaterThanOrEqual(4);
    expect(activeCars(2, 3)).toBe(2);
  });
});
