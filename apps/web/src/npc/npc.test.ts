import { describe, expect, it } from 'vitest';
import { Route } from './route';
import { ROUTE_DEFS } from './routes';
import { safeSpeed, stepSpeed } from './traffic';
import { CYCLE, lightStateAt, timeToChange } from './trafficLights';

describe('Route', () => {
  const def = ROUTE_DEFS.find((r) => r.id === 'east-north')!;
  const route = new Route(def);

  it('has a plausible length and wraps on closed routes', () => {
    expect(route.length).toBeGreaterThan(1000);
    const a = route.at(5);
    const b = route.at(5 + route.length);
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.01);
  });

  it('produces unit tangents with the left normal perpendicular', () => {
    for (let s = 0; s < route.length; s += 37) {
      const p = route.at(s);
      expect(Math.hypot(p.tx, p.tz)).toBeCloseTo(1, 3);
      expect(p.tx * p.nx + p.tz * p.nz).toBeCloseTo(0, 3);
    }
  });

  it('rounds corners: consecutive points never jump', () => {
    let prev = route.at(0);
    for (let s = 1; s < route.length; s += 1) {
      const p = route.at(s);
      expect(Math.hypot(p.x - prev.x, p.z - prev.z)).toBeLessThan(1.6);
      prev = p;
    }
  });

  it('clamps on open routes and follows the bridge deck height', () => {
    const bridge = new Route(ROUTE_DEFS.find((r) => r.id === 'bridge-east')!);
    expect(bridge.at(-10).x).toBeCloseTo(bridge.at(0).x);
    const mid = bridge.at(bridge.length / 2);
    expect(mid.y).toBeCloseTo(5, 1);
    expect(bridge.at(0).y).toBeCloseTo(0, 1);
  });

  it('left normal points to the driver-left (east-bound traffic keeps to -z)', () => {
    const p = new Route(ROUTE_DEFS.find((r) => r.id === 'bridge-east')!).at(200);
    expect(p.tx).toBeGreaterThan(0.99);
    expect(p.nz).toBeLessThan(-0.99);
  });
});

describe('traffic lights', () => {
  it('cycles green -> yellow -> red and repeats', () => {
    expect(lightStateAt(0, 0)).toBe('green');
    expect(lightStateAt(CYCLE.green + 0.5, 0)).toBe('yellow');
    expect(lightStateAt(CYCLE.green + CYCLE.yellow + 1, 0)).toBe('red');
    expect(lightStateAt(CYCLE.green + CYCLE.yellow + CYCLE.red + 0.1, 0)).toBe('green');
  });
  it('reports time until the next change', () => {
    expect(timeToChange(0, 0)).toBeCloseTo(CYCLE.green);
    expect(timeToChange(CYCLE.green + 1, 0)).toBeCloseTo(CYCLE.yellow - 1);
  });
});

describe('car following', () => {
  it('stops short of an obstacle', () => {
    expect(safeSpeed(2.5)).toBe(0);
    expect(safeSpeed(30)).toBeGreaterThan(safeSpeed(10));
  });
  it('accelerates gently and brakes harder', () => {
    expect(stepSpeed(0, 10, 1)).toBeLessThan(3);
    expect(stepSpeed(10, 0, 1)).toBeLessThanOrEqual(3);
  });
});
