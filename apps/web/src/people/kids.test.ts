import { describe, expect, it } from 'vitest';
import {
  BALL_RADIUS,
  KidGame,
  bounceHeight,
  isThreatened,
  scatterRange,
  toWorld,
  type KidSpot,
  type Vehicle,
} from './kids';

const spot = (kind: KidSpot['kind']): KidSpot => ({ x: 100, z: 50, tx: 1, tz: 0, half: 3, kind });
const rngSeq = (): (() => number) => {
  let s = 11;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
};

describe('bounceHeight', () => {
  it('is zero at both ends, never negative, and bounded by the peak', () => {
    expect(bounceHeight(0, 2, 1)).toBeCloseTo(0);
    expect(bounceHeight(1, 2, 1)).toBeCloseTo(0, 5);
    for (let f = 0; f <= 1; f += 0.05) {
      const h = bounceHeight(f, 2, 0.6);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThanOrEqual(0.6);
    }
  });
  it('bounces repeatedly (two humps for two bounces)', () => {
    expect(bounceHeight(0.25, 2, 1)).toBeGreaterThan(0.5);
    expect(bounceHeight(0.5, 2, 1)).toBeLessThan(0.05);
    expect(bounceHeight(0.75, 2, 1)).toBeGreaterThan(0.3);
  });
});

describe('threat detection', () => {
  it('ignores parked/slow vehicles and far ones; reacts earlier to fast ones', () => {
    expect(isThreatened(0, 0, [{ x: 3, z: 0, speed: 0.2 }])).toBe(false);
    expect(isThreatened(0, 0, [{ x: 500, z: 0, speed: 20 }])).toBe(false);
    expect(isThreatened(0, 0, [{ x: 15, z: 0, speed: 10 }])).toBe(true);
    expect(scatterRange(15)).toBeGreaterThan(scatterRange(3));
    expect(scatterRange(200)).toBeLessThanOrEqual(30);
  });
});

describe('toWorld', () => {
  it('maps lane coordinates using the left normal', () => {
    const p = toWorld(spot('cricket'), 2, 1);
    expect(p).toEqual({ x: 102, z: 51 });
  });
});

describe('KidGame', () => {
  for (const kind of ['cricket', 'football'] as const) {
    it(`${kind}: ball stays above ground, near the kids, and keeps moving`, () => {
      const g = new KidGame(spot(kind), 4, rngSeq());
      const seen = new Set<string>();
      for (let t = 0; t < 600; t++) {
        g.update(0.1, []);
        expect(g.ball.y).toBeGreaterThanOrEqual(BALL_RADIUS - 1e-9);
        expect(Math.abs(g.ball.u)).toBeLessThan(8);
        expect(Math.abs(g.ball.w)).toBeLessThan(3);
        seen.add(g.ball.u.toFixed(1));
      }
      expect(seen.size).toBeGreaterThan(20);
    });
  }

  it('kids are clear of the carriageway before a fast vehicle reaches them', () => {
    const g = new KidGame(spot('football'), 5, rngSeq());
    const car: Vehicle = { x: 100 - 60, z: 50, speed: 12 };
    let minOffRoadAtArrival = Infinity;
    for (let t = 0; t < 120; t++) {
      car.x += car.speed * 0.1;
      g.update(0.1, [car]);
      if (car.x >= 100 - 3) {
        for (const k of g.kids)
          if (Math.abs(k.u - (car.x - 100)) < 2.5)
            minOffRoadAtArrival = Math.min(minOffRoadAtArrival, Math.abs(k.w));
      }
    }
    // Whoever was near the car's path had left the road (|w| >= half) by then.
    expect(minOffRoadAtArrival).toBeGreaterThanOrEqual(3);
  });

  it('scatters on approach, then returns to play once the vehicle is gone', () => {
    const g = new KidGame(spot('cricket'), 4, rngSeq());
    for (let i = 0; i < 10; i++) g.update(0.1, []);
    expect(g.scattered).toBe(false);
    for (let i = 0; i < 20; i++) g.update(0.1, [{ x: 90, z: 50, speed: 8 }]);
    expect(g.scattered).toBe(true);
    expect(g.anyOnRoad).toBe(false);
    for (let i = 0; i < 200; i++) g.update(0.1, []);
    expect(g.scattered).toBe(false);
    expect(g.kids.every((k) => k.state === 'play')).toBe(true);
    for (const k of g.kids) {
      expect(k.u).toBeCloseTo(k.homeU, 3);
      expect(k.w).toBeCloseTo(k.homeW, 3);
    }
  });
});
