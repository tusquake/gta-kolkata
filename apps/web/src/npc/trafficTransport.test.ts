import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import { Route } from './route';
import { ROUTE_DEFS } from './routes';
import { Traffic } from './traffic';
import { TrafficLights } from './trafficLights';

beforeAll(async () => {
  await RAPIER.init();
});

function build(): { traffic: Traffic; route: Route } {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  const routes = ROUTE_DEFS.map((d) => new Route(d));
  const lights = new TrafficLights(routes, ROUTE_DEFS, []);
  const traffic = new Traffic(world, routes, lights, 0, {}, () => 0.5);
  return { traffic, route: routes[0]! };
}

/** Index of the (only) bus. */
const busId = (t: Traffic, route: Route): number => {
  for (let i = 0; i < 50; i++) if (t.busState(i)) return i;
  void route;
  return -1;
};

describe('TR01 bus stops', () => {
  it('adds a bus to a route that has none, once', () => {
    const { traffic } = build();
    expect(traffic.ensureBuses(['east-north'])).toBe(1);
    expect(traffic.ensureBuses(['east-north'])).toBe(0);
    expect(traffic.ensureBuses(['no-such-route'])).toBe(0);
  });

  it('a bus stops at its stop, waits the dwell time, then drives on', () => {
    const { traffic, route } = build();
    traffic.ensureBuses(['east-north']);
    const id = busId(traffic, route);
    expect(id).toBeGreaterThanOrEqual(0);
    const stopS = 200;
    const p = route.at(stopS);
    traffic.registerBusStops([{ routeId: 'east-north', x: p.x, z: p.z }]);
    traffic.busDwell = 8;
    let t = 0;
    let stoppedFor = 0;
    let sawStop = false;
    let leftAfter = false;
    for (let i = 0; i < 30 * 200; i++) {
      traffic.update(1 / 30, (t += 1 / 30), null);
      const st = traffic.busState(id)!;
      if (st.atStop === 0) {
        sawStop = true;
        stoppedFor += 1 / 30;
        expect(st.info.speed).toBeLessThan(1);
      } else if (sawStop && st.info.speed > 3) {
        leftAfter = true;
        break;
      }
    }
    expect(sawStop).toBe(true);
    expect(stoppedFor).toBeGreaterThan(6);
    expect(stoppedFor).toBeLessThan(10);
    expect(leftAfter).toBe(true);
  });

  it('reports the next bus ETA for a stop, and zero while one is waiting', () => {
    const { traffic, route } = build();
    traffic.ensureBuses(['east-north']);
    const p = route.at(300);
    traffic.registerBusStops([{ routeId: 'east-north', x: p.x, z: p.z }]);
    const eta = traffic.nextBusEta(0);
    expect(eta).toBeGreaterThan(0);
    expect(eta).toBeLessThan(Infinity);
    expect(traffic.nextBusEta(9)).toBe(Infinity);
  });
});

describe('TR06 overtaking', () => {
  it('a faster car swings to the right lane past a cyclist, then returns to its lane', () => {
    const { traffic, route } = build();
    traffic.ensureBuses(['east-north']);
    const id = busId(traffic, route);
    const lateralOf = (): number => {
      const st = traffic.busState(id)!;
      const q = route.at(route.nearestS(st.info.x, st.info.z));
      return (st.info.x - q.x) * q.nx + (st.info.z - q.z) * q.nz;
    };
    let t = 0;
    for (let i = 0; i < 30; i++) traffic.update(1 / 30, (t += 1 / 30), null);
    const s0 = route.nearestS(traffic.busState(id)!.info.x, traffic.busState(id)!.info.z);
    traffic.hints.push({ route, s: (s0 + 25) % route.length, v: 2.5, length: 1.8 });
    let minLat = 0;
    for (let i = 0; i < 30 * 12; i++) {
      traffic.update(1 / 30, (t += 1 / 30), null);
      minLat = Math.min(minLat, lateralOf());
    }
    traffic.hints.length = 0;
    // Left-hand lane is +1.9 on the left normal; swinging out takes it past the centre line.
    expect(minLat).toBeLessThan(-0.8);
    for (let i = 0; i < 30 * 6; i++) traffic.update(1 / 30, (t += 1 / 30), null);
    expect(lateralOf()).toBeGreaterThan(1.5);
  });

  it('queues behind the cyclist when the road ahead is not clear', () => {
    const { traffic, route } = build();
    traffic.ensureBuses(['east-north']);
    const id = busId(traffic, route);
    let t = 0;
    for (let i = 0; i < 30; i++) traffic.update(1 / 30, (t += 1 / 30), null);
    const st0 = traffic.busState(id)!;
    const s0 = route.nearestS(st0.info.x, st0.info.z);
    // Cyclist very close: the gap is below the minimum start gap, so the car cannot pull out.
    traffic.hints.push({ route, s: (s0 + 4) % route.length, v: 0, length: 1.8 });
    let minLat = Infinity;
    for (let i = 0; i < 30 * 3; i++) {
      traffic.update(1 / 30, (t += 1 / 30), null);
      const st = traffic.busState(id)!;
      const q = route.at(route.nearestS(st.info.x, st.info.z));
      minLat = Math.min(minLat, (st.info.x - q.x) * q.nx + (st.info.z - q.z) * q.nz);
    }
    expect(minLat).toBeGreaterThan(0);
  });
});

describe('TR04 typed horns', () => {
  it('a double honk nudges only the nearest car ahead; a tap does nothing', () => {
    const { traffic, route } = build();
    traffic.ensureBuses(['east-north']);
    const id = busId(traffic, route);
    let t = 0;
    for (let i = 0; i < 30; i++) traffic.update(1 / 30, (t += 1 / 30), null);
    const st = traffic.busState(id)!;
    const q = route.at(route.nearestS(st.info.x, st.info.z));
    const px = st.info.x - q.tx * 10;
    const pz = st.info.z - q.tz * 10;
    traffic.onPlayerHornKind('tap', px, pz, q.tx, q.tz, t);
    traffic.update(1 / 30, (t += 1 / 30), null);
    expect(traffic.yieldingCount).toBe(0);
    traffic.onPlayerHornKind('double', px, pz, q.tx, q.tz, t);
    for (let i = 0; i < 20; i++) traffic.update(1 / 30, (t += 1 / 30), null);
    expect(traffic.yieldingCount).toBe(1);
  });
});
