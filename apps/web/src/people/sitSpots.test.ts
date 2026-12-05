import { describe, expect, it } from 'vitest';
import {
  CHAI_HEALTH_PER_SECOND,
  CHAI_SECONDS,
  CHAI_STAMINA_PER_SECOND,
  ChaiBoost,
  FIXED_SIT_SPOTS,
  buildSitSpots,
  nearestSpot,
} from './sitSpots';

const stalls = Array.from({ length: 12 }, (_, i) => ({
  x: i * 50,
  z: 10,
  type: i % 2 === 0 ? 0 : 1,
}));

describe('sit spots', () => {
  it('offers at least ten spots with unique ids when the world has chai stalls', () => {
    const spots = buildSitSpots(stalls);
    expect(spots.length).toBeGreaterThanOrEqual(10);
    expect(new Set(spots.map((s) => s.id)).size).toBe(spots.length);
    expect(spots.filter((s) => s.kind === 'stool').every((s) => s.chai)).toBe(true);
  });

  it('keeps the fixed spots when there are no stalls and spaces stools out', () => {
    expect(buildSitSpots([])).toEqual([...FIXED_SIT_SPOTS]);
    const close = [0, 10, 20, 30, 200].map((x) => ({ x, z: 0, type: 0 }));
    expect(buildSitSpots(close).filter((s) => s.kind === 'stool')).toHaveLength(2);
  });

  it('finds the nearest spot within reach only', () => {
    const spots = buildSitSpots(stalls);
    const s = spots[0]!;
    expect(nearestSpot(spots, s.x + 1, s.z)).toBe(s);
    expect(nearestSpot(spots, 9999, 9999)).toBeNull();
    expect(nearestSpot(spots, s.x + 3, s.z, 2)).toBeNull();
  });
});

describe('ChaiBoost', () => {
  it('pays stamina and health over its duration, then stops', () => {
    const b = new ChaiBoost();
    expect(b.tick(1)).toEqual({ stamina: 0, health: 0 });
    b.start();
    let stamina = 0;
    let health = 0;
    for (let i = 0; i < 400; i++) {
      const r = b.tick(0.05);
      stamina += r.stamina;
      health += r.health;
    }
    expect(b.active).toBe(false);
    expect(stamina).toBeCloseTo(CHAI_SECONDS * CHAI_STAMINA_PER_SECOND, 5);
    expect(health).toBeCloseTo(CHAI_SECONDS * CHAI_HEALTH_PER_SECOND, 5);
  });

  it('can be cancelled when the player stands up', () => {
    const b = new ChaiBoost();
    b.start();
    b.stop();
    expect(b.active).toBe(false);
  });
});
