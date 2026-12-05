import { describe, expect, it } from 'vitest';
import {
  ALERT_GAP,
  FOLLOW_RANGE,
  ROAD_USER_SPECS,
  cruiseSpeed,
  followCap,
  isAvenue,
  kerbOffset,
  makeRoadUser,
  pickKind,
  stepRoadUser,
  type RoadUserContext,
} from './roadUsers';

const quiet: RoadUserContext = { calm: false, behind: null, audible: true };

describe('kinds and speeds', () => {
  it('picks every kind and respects the weights order', () => {
    const seen = new Set([0.01, 0.6, 0.9].map(pickKind));
    expect(seen).toEqual(new Set(['cyclist', 'handcart', 'rickshaw']));
  });
  it('is slower than traffic and ordered cyclist > rickshaw > handcart', () => {
    for (const k of ['cyclist', 'handcart', 'rickshaw'] as const) {
      expect(cruiseSpeed(k, 1)).toBeLessThanOrEqual(5);
      expect(cruiseSpeed(k, 0)).toBeGreaterThanOrEqual(ROAD_USER_SPECS[k].speed[0]);
    }
    expect(cruiseSpeed('cyclist', 0)).toBeGreaterThan(cruiseSpeed('rickshaw', 1) - 0.01);
    expect(cruiseSpeed('rickshaw', 0)).toBeGreaterThan(cruiseSpeed('handcart', 1));
  });
});

describe('geometry', () => {
  it('only avenues (half width >= 6) qualify, and the kerb offset stays on the road', () => {
    expect(isAvenue(7)).toBe(true);
    expect(isAvenue(3)).toBe(false);
    for (const half of [6, 7, 8]) {
      const o = kerbOffset(half);
      expect(o).toBeLessThan(half);
      expect(o).toBeGreaterThan(2);
    }
  });
});

describe('followCap', () => {
  it('is unlimited far away and tightens toward the user speed as the gap closes', () => {
    expect(followCap(FOLLOW_RANGE + 1, 4)).toBe(Infinity);
    expect(followCap(12, 4)).toBeGreaterThan(followCap(4, 4));
    expect(followCap(0, 4)).toBe(4);
    expect(followCap(-3, 4)).toBe(4);
    expect(followCap(8, 1.4)).toBeLessThan(5);
  });
});

describe('stepRoadUser', () => {
  it('moves along the route at its cruise speed', () => {
    const u = makeRoadUser('cyclist', 10, () => 0.5);
    for (let i = 0; i < 100; i++) stepRoadUser(u, 0.1, quiet, () => 0.5);
    expect(u.s).toBeCloseTo(10 + u.cruise * 10, 0);
  });
  it('rings the bell now and then, but never in a calm zone or out of earshot', () => {
    const run = (ctx: RoadUserContext) => {
      const u = makeRoadUser('cyclist', 0, () => 0.1);
      let rings = 0;
      for (let t = 0; t < 600; t++) if (stepRoadUser(u, 0.1, ctx, () => 0.3)) rings++;
      return rings;
    };
    expect(run(quiet)).toBeGreaterThan(2);
    expect(run({ ...quiet, calm: true })).toBe(0);
    expect(run({ ...quiet, audible: false })).toBe(0);
  });
  it('slows down in a calm zone', () => {
    const u = makeRoadUser('cyclist', 0, () => 0.5);
    for (let i = 0; i < 100; i++) stepRoadUser(u, 0.1, { ...quiet, calm: true }, () => 0.5);
    expect(u.v).toBeLessThan(u.cruise * 0.7);
  });
  it('nudges to the kerb and rings when a faster vehicle comes up close behind', () => {
    const u = makeRoadUser('handcart', 0, () => 0.5);
    const ctx: RoadUserContext = { ...quiet, behind: { gap: ALERT_GAP - 2, speed: 8 } };
    let rang = false;
    for (let i = 0; i < 30; i++) rang = stepRoadUser(u, 0.1, ctx, () => 0.5) || rang;
    expect(u.swerve).toBe(1);
    expect(rang).toBe(true);
    for (let i = 0; i < 40; i++) stepRoadUser(u, 0.1, quiet, () => 0.5);
    expect(u.swerve).toBe(0);
  });
});
