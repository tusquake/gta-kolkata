import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import { Route } from './route';
import { ROUTE_DEFS } from './routes';
import { EMERGENCY_RANGE, EMERGENCY_STOP_RANGE, Traffic, emergencySpeedCap } from './traffic';
import { TrafficLights } from './trafficLights';

beforeAll(async () => {
  await RAPIER.init();
});

describe('emergencySpeedCap', () => {
  // A car at the origin heading +x (tangent (1,0)).
  const cap = (ex: number, ez: number) => emergencySpeedCap(0, 0, 1, 0, ex, ez);

  it('ignores a siren far behind, ahead, or in another street', () => {
    expect(cap(-(EMERGENCY_RANGE + 5), 0)).toBe(Infinity);
    expect(cap(30, 0)).toBe(Infinity); // already passed us
    expect(cap(-20, 40)).toBe(Infinity); // parallel road far to the side
  });

  it('slows cars with a siren 12..40 m behind and stops them when closer', () => {
    const slow = cap(-25, 1.5);
    expect(slow).toBeGreaterThan(0);
    expect(slow).toBeLessThan(5);
    expect(cap(-(EMERGENCY_STOP_RANGE - 2), 1.5)).toBe(0);
  });

  it('lets the car go as soon as the ambulance is alongside or past', () => {
    expect(cap(-1, 1.5)).toBe(0); // still just behind: hold
    expect(cap(5, 1.5)).toBe(Infinity);
  });
});

describe('Traffic.setEmergency', () => {
  const build = () => {
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    const routes = ROUTE_DEFS.map((d) => new Route(d));
    const lights = new TrafficLights(routes, ROUTE_DEFS, []);
    const traffic = new Traffic(world, [routes[0]!], lights, 1, {}, () => 0.5);
    return { traffic, route: routes[0]! };
  };

  it('traffic keeps rolling with no emergency', () => {
    const { traffic } = build();
    let t = 0;
    for (let i = 0; i < 300; i++) traffic.update(1 / 30, (t += 1 / 30), null);
    expect(traffic.nearest(0, 0)!.v).toBeGreaterThan(3);
    expect(traffic.yieldingCount).toBe(0);
  });

  it('slows and stops for a siren behind, then resumes once it is cleared', () => {
    const { traffic, route } = build();
    let t = 0;
    for (let i = 0; i < 60; i++) traffic.update(1 / 30, (t += 1 / 30), null);
    const car = traffic.nearest(0, 0)!;
    const p = route.at(route.nearestS(car.x, car.z));
    // Siren 8 m behind the car, on its line.
    // Siren 30 m behind: the car slows to a crawl (and creeps on) but is not stopped.
    traffic.setEmergency({ x: car.x - p.tx * 30, z: car.z - p.tz * 30 });
    for (let i = 0; i < 60; i++) traffic.update(1 / 30, (t += 1 / 30), null);
    expect(traffic.nearest(car.x, car.z)!.v).toBeLessThanOrEqual(2.6);
    expect(traffic.yieldingCount).toBe(1);
    // The siren stays right behind the car: it stops.
    for (let i = 0; i < 240; i++) {
      const c = traffic.nearest(car.x, car.z)!;
      const q = route.at(route.nearestS(c.x, c.z));
      traffic.setEmergency({ x: c.x - q.tx * 8, z: c.z - q.tz * 8 });
      traffic.update(1 / 30, (t += 1 / 30), null);
    }
    expect(traffic.nearest(car.x, car.z)!.v).toBeLessThan(0.1);
    traffic.setEmergency(null);
    for (let i = 0; i < 300; i++) traffic.update(1 / 30, (t += 1 / 30), null);
    expect(traffic.nearest(0, 0)!.v).toBeGreaterThan(3);
    expect(traffic.yieldingCount).toBe(0);
  });
});
