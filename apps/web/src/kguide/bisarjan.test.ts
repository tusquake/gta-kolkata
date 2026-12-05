import { describe, expect, it } from 'vitest';
import { dayOfYear } from '../culture/calendar/seasons';
import {
  BISARJAN_ROUTE,
  CARRY_HEIGHT,
  LOWER_SECONDS,
  Procession,
  SPEED,
  bisarjanTime,
  idolHeight,
  pointAt,
  routeLength,
} from './bisarjan';
import { pujaDay } from './pujaWeek';

const run = (p: Procession, secs: number, at: { x: number; z: number } | null) => {
  for (let t = 0; t < secs; t += 0.25) p.update(0.25, at);
};

describe('route', () => {
  it('has a positive length ending at the ghat', () => {
    expect(routeLength(BISARJAN_ROUTE)).toBeGreaterThan(100);
    const end = pointAt(BISARJAN_ROUTE, 1e6);
    expect(end.x).toBeCloseTo(43);
    expect(end.z).toBeCloseTo(-71);
  });
  it('interpolates and points along the segment', () => {
    const start = pointAt(BISARJAN_ROUTE, 0);
    expect(start).toMatchObject({ x: 58, z: -250 });
    const mid = pointAt(BISARJAN_ROUTE, 50);
    expect(mid.z).toBeCloseTo(-200);
    expect(mid.heading).toBeCloseTo(0); // due +z
  });
  it('clamps negative distance', () => {
    expect(pointAt(BISARJAN_ROUTE, -5).z).toBeCloseTo(-250);
  });
});

describe('time window', () => {
  const at = (hour: number, d = 20) => pujaDay({ dayOfYear: dayOfYear(10, d), hour });
  it('only on Dashami evening', () => {
    expect(bisarjanTime(at(18), 18)).toBe(true);
    expect(bisarjanTime(at(12), 12)).toBe(false);
    expect(bisarjanTime(at(21), 21)).toBe(false);
    expect(bisarjanTime(at(18, 19), 18)).toBe(false);
    expect(bisarjanTime(null, 18)).toBe(false);
  });
});

describe('Procession', () => {
  it('marches, lowers, then ends', () => {
    const p = new Procession();
    expect(p.start()).toBe(true);
    expect(p.start()).toBe(false);
    p.update(10, null);
    expect(p.distance).toBeGreaterThan(0);
    while (p.phase === 'marching') p.update(0.25, null);
    expect(p.phase).toBe('lowering');
    expect(p.idol().y).toBeLessThanOrEqual(CARRY_HEIGHT);
    run(p, LOWER_SECONDS + 1, null);
    expect(p.phase).toBe('done');
    expect(p.idol().y).toBeLessThan(0);
  });
  it('rewards walking with it, not watching from afar', () => {
    const near = new Procession();
    near.start();
    while (near.phase === 'marching') near.update(0.25, near.idol());
    expect(near.company).toBeGreaterThan(0.9);
    expect(near.reward().walkedWith).toBe(true);
    expect(near.reward().rupees).toBeGreaterThan(0);

    const far = new Procession();
    far.start();
    while (far.phase === 'marching') far.update(0.25, { x: 900, z: 900 });
    expect(far.reward()).toEqual({ rupees: 0, xp: 0, walkedWith: false });
  });
  it('slows down when nobody is near so the player can catch up', () => {
    const a = new Procession();
    a.start();
    a.update(1, null);
    const b = new Procession();
    b.start();
    b.update(1, b.idol());
    expect(a.distance).toBeLessThan(b.distance);
    expect(b.distance).toBeCloseTo(SPEED);
  });
  it('lowers smoothly and monotonically', () => {
    let prev = idolHeight(0);
    expect(prev).toBe(CARRY_HEIGHT);
    for (let t = 0.1; t <= 1; t += 0.1) {
      const h = idolHeight(t);
      expect(h).toBeLessThan(prev);
      prev = h;
    }
  });
  it('can be reset and replayed', () => {
    const p = new Procession();
    p.start();
    p.update(5, null);
    p.reset();
    expect(p.phase).toBe('idle');
    expect(p.start()).toBe(true);
    expect(p.distance).toBe(0);
  });
});
