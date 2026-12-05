import { describe, expect, it } from 'vitest';
import { DRY_RATE, WET_RATE, puddleAmount, wetTarget, wetness } from './wetness';

describe('wetness', () => {
  it('stays dry in clear weather', () => {
    expect(wetness(0, 0, 10)).toBe(0);
  });
  it('soaks within seconds in heavy rain', () => {
    let w = 0;
    for (let i = 0; i < 6; i++) w = wetness(w, 1, 1);
    expect(w).toBe(1);
  });
  it('dries much more slowly than it soaks', () => {
    expect(DRY_RATE).toBeLessThan(WET_RATE / 10);
    const w = wetness(1, 0, 10);
    expect(w).toBeCloseTo(1 - DRY_RATE * 10, 6);
    expect(w).toBeGreaterThan(0.85);
  });
  it('is still damp 30 s after the rain stops, and dry after about two minutes', () => {
    let w = 1;
    for (let i = 0; i < 30; i++) w = wetness(w, 0, 1);
    expect(w).toBeGreaterThan(0.6);
    for (let i = 0; i < 100; i++) w = wetness(w, 0, 1);
    expect(w).toBe(0);
  });
  it('drizzle settles at a partial wetness and never overshoots', () => {
    let w = 0;
    for (let i = 0; i < 100; i++) w = wetness(w, 0.35, 1);
    expect(w).toBeCloseTo(wetTarget(0.35), 6);
    expect(w).toBeLessThan(1);
  });
  it('puddles appear only when wet', () => {
    expect(puddleAmount(0.1)).toBe(0);
    expect(puddleAmount(1)).toBe(1);
    expect(puddleAmount(0.6)).toBeGreaterThan(0);
  });
});
