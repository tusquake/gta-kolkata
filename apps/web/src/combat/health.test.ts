import { describe, expect, it } from 'vitest';
import { Health } from './health';

describe('Health', () => {
  it('starts full and takes damage', () => {
    const h = new Health();
    expect(h.value).toBe(100);
    expect(h.damage(30)).toBe(30);
    expect(h.value).toBe(70);
    expect(h.fraction).toBeCloseTo(0.7);
  });
  it('never goes below zero and reports death', () => {
    const h = new Health();
    expect(h.damage(500)).toBe(100);
    expect(h.dead).toBe(true);
    expect(h.damage(5)).toBe(0);
  });
  it('ignores bad numbers and god mode damage', () => {
    const h = new Health();
    h.damage(-5);
    h.damage(NaN);
    expect(h.value).toBe(100);
    h.godMode = true;
    expect(h.damage(50)).toBe(0);
    expect(h.value).toBe(100);
  });
  it('heals up to max only and not when dead', () => {
    const h = new Health();
    h.damage(40);
    expect(h.heal(100)).toBe(40);
    expect(h.value).toBe(100);
    h.damage(100);
    expect(h.heal(10)).toBe(0);
  });
  it('regenerates only after the calm delay', () => {
    const h = new Health({ regenDelay: 5, regenRate: 2 });
    h.damage(50);
    h.update(4.9);
    expect(h.value).toBe(50);
    expect(h.inCombat).toBe(true);
    h.update(0.2); // delay reached, 0.2 s of regen at 2/s is not applied for the first 0.1
    expect(h.value).toBeGreaterThan(50);
    h.update(10);
    expect(h.value).toBeCloseTo(50 + 2 * 10.2, 5);
    h.update(100);
    expect(h.value).toBe(100);
  });
  it('taking damage resets the regen timer; reset restores full', () => {
    const h = new Health({ regenDelay: 5, regenRate: 10 });
    h.damage(50);
    h.update(6);
    const v = h.value;
    h.damage(1);
    h.update(3);
    expect(h.value).toBe(v - 1);
    h.reset();
    expect(h.value).toBe(100);
  });
});
