import { describe, expect, it } from 'vitest';
import { ARREST_SECONDS, ArrestMeter, type ArrestInput } from './arrest';

const base: ArrestInput = { stars: 2, footDist: 1.5, carDist: Infinity, playerSpeed: 0 };

describe('ArrestMeter', () => {
  it('busts after 2 s of being caught', () => {
    const m = new ArrestMeter();
    expect(m.update(1, base)).toBe(false);
    expect(m.progress).toBeCloseTo(0.5);
    expect(m.update(ARREST_SECONDS - 1, base)).toBe(true);
    expect(m.held).toBe(0);
  });
  it('needs stars', () => {
    const m = new ArrestMeter();
    expect(m.update(5, { ...base, stars: 0 })).toBe(false);
  });
  it('cars use a longer reach than foot officers', () => {
    const m = new ArrestMeter();
    expect(m.update(3, { ...base, footDist: Infinity, carDist: 5 })).toBe(true);
    expect(new ArrestMeter().update(3, { ...base, footDist: 4, carDist: Infinity })).toBe(false);
  });
  it('cannot be grabbed while moving fast, or in god mode', () => {
    expect(new ArrestMeter().update(5, { ...base, playerSpeed: 12 })).toBe(false);
    expect(new ArrestMeter().update(5, { ...base, immune: true })).toBe(false);
  });
  it('progress drains when you break away', () => {
    const m = new ArrestMeter();
    m.update(1.5, base);
    m.update(1, { ...base, footDist: 20 });
    expect(m.progress).toBeLessThan(0.1);
  });
});
