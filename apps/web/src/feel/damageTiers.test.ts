import { describe, expect, it } from 'vitest';
import { Damage } from '../activities/fuel';
import { TIER_ORDER, lookOf, powerMultiplier, seeded, smokeFor, tierOf } from './damageTiers';

describe('damage tiers', () => {
  it('maps the damage fraction to tiers', () => {
    expect(tierOf(0)).toBe('clean');
    expect(tierOf(0.1)).toBe('clean');
    expect(tierOf(0.2)).toBe('dented');
    expect(tierOf(0.6)).toBe('heavy');
    expect(tierOf(0.9)).toBe('wrecked');
    expect(tierOf(NaN)).toBe('clean');
  });
  it('tiers escalate: look, smoke; only a wreck loses power', () => {
    const jit = TIER_ORDER.map((t) => lookOf(t).jitter);
    expect([...jit].sort((a, b) => a - b)).toEqual(jit);
    expect(smokeFor('clean').rate).toBe(0);
    expect(smokeFor('dented').rate).toBe(0);
    expect(smokeFor('heavy').rate).toBeGreaterThan(0);
    expect(smokeFor('wrecked').rate).toBeGreaterThan(smokeFor('heavy').rate);
    expect(powerMultiplier('heavy')).toBe(1);
    expect(powerMultiplier('wrecked')).toBeLessThan(1);
    expect(lookOf('clean')).toEqual({ paint: 1, jitter: 0, tilt: 0, hood: 0 });
  });
  it('crashes raise damage through the tiers and a repair resets it', () => {
    const d = new Damage();
    expect(tierOf(d.fraction)).toBe('clean');
    d.hit(10);
    expect(tierOf(d.fraction)).toBe('dented');
    d.hit(14);
    expect(tierOf(d.fraction)).toBe('heavy');
    d.hit(20);
    expect(tierOf(d.fraction)).toBe('wrecked');
    d.repair();
    expect(tierOf(d.fraction)).toBe('clean');
  });
  it('seeded noise is deterministic and in range', () => {
    expect(seeded(7)).toBe(seeded(7));
    for (let i = 0; i < 40; i++) expect(Math.abs(seeded(i))).toBeLessThanOrEqual(1);
  });
});
