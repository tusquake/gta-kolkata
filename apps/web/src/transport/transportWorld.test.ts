import { describe, expect, it } from 'vitest';
import { RED_LIGHT_CROSSINGS } from '../activities/fines';
import { Route } from '../npc/route';
import { ROUTE_DEFS } from '../npc/routes';
import { TrafficLights } from '../npc/trafficLights';
import { BUS_STOP_DEFS } from './busRoute';
import { pickPoliceCrossings, signalAt, signalToLight } from './handSignal';

describe('bus stops on the real route network', () => {
  it('every stop sits on a wide avenue edge of an existing route, clear of the zebras', () => {
    const routes = ROUTE_DEFS.map((d) => new Route(d));
    const lights = new TrafficLights(routes);
    for (const s of BUS_STOP_DEFS) {
      const def = ROUTE_DEFS.find((r) => r.id === s.route)!;
      expect(def, s.id).toBeDefined();
      expect(def.widths[s.edge]).toBeGreaterThanOrEqual(14);
      expect(s.t).toBeGreaterThan(0.05);
      expect(s.t).toBeLessThan(0.95);
      const a = def.pts[s.edge]!;
      const b = def.pts[(s.edge + 1) % def.pts.length]!;
      const x = a[0] + (b[0] - a[0]) * s.t;
      const z = a[1] + (b[1] - a[1]) * s.t;
      for (const c of lights.crossings) {
        expect(Math.hypot(c.x - x, c.z - z), `${s.id} vs crossing ${c.index}`).toBeGreaterThan(20);
      }
    }
  });

  it('at least two stops share a route so a ride between stops is possible', () => {
    const count = new Map<string, number>();
    for (const s of BUS_STOP_DEFS) count.set(s.route, (count.get(s.route) ?? 0) + 1);
    expect(Math.max(...count.values())).toBeGreaterThanOrEqual(2);
  });
});

describe('police crossings on the real network', () => {
  it('picks four to six busy crossings and lets the signal override the lamps', () => {
    const routes = ROUTE_DEFS.map((d) => new Route(d));
    const lights = new TrafficLights(routes);
    const picks = pickPoliceCrossings(
      lights.crossings.map((c) => ({ index: c.index, half: c.half })),
    );
    expect(picks.length).toBeGreaterThanOrEqual(4);
    expect(picks.length).toBeLessThanOrEqual(6);
    // Some picked crossings have no red-light camera (so police fines apply there).
    expect(picks.some((i) => !RED_LIGHT_CROSSINGS.includes(i))).toBe(true);
    const i = picks[0]!;
    lights.setOverride(i, signalToLight(signalAt(20, 0)));
    expect(lights.state(i, 0)).toBe('red');
    lights.setOverride(i, null);
    expect(['green', 'yellow', 'red']).toContain(lights.state(i, 0));
  });
});
