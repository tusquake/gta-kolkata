import { describe, expect, it } from 'vitest';
import { RIVER_HALF_WIDTH } from '../world/constants';
import {
  cowBlocking,
  cowHintSpeed,
  dogMood,
  makeCow,
  makeDog,
  stepCow,
  stepDog,
  type Dog,
} from './animals';
import { balconyAct, balconySlot, clothSway, laundryOut, washingLine } from './laundry';
import { loopDistance, maidanPlan, rectLoop, yogaPose, yogaSlot } from './maidan';
import { marketActivity, marketEnvelope, marketLayout } from './markets';
import {
  BOATS,
  GHATS,
  batherAct,
  batherCount,
  batherLevel,
  batherSlot,
  boatOut,
  boatPose,
  garlandPos,
  garlandRate,
} from './riverLife';
import { pickSpots, seeded, type RoadSample } from './shared';
import {
  depthFrac,
  floodSpotFrom,
  inFlood,
  litterAmount,
  speedFactor,
  tractionFactor,
  trafficWadeSpeed,
  wadeDrag,
  waterDepth,
} from './waterlog';

const rng = seeded(7);
const ROAD: RoadSample = { x: 10, z: 20, tx: 1, tz: 0, half: 3 };

describe('river life (CL01)', () => {
  it('has a morning bath rush and an empty night', () => {
    expect(batherLevel(7, 0)).toBeCloseTo(1, 1);
    expect(batherLevel(2, 0)).toBe(0);
    expect(batherLevel(13, 0)).toBe(0);
    expect(batherLevel(17.7, 0)).toBeGreaterThan(0.2);
    expect(batherLevel(7, 1)).toBeLessThan(batherLevel(7, 0));
  });
  it('counts bathers within the cap', () => {
    for (let g = 0; g < GHATS.length; g++) {
      expect(batherCount(7, 0, g)).toBeGreaterThan(1);
      expect(batherCount(7, 0, g)).toBeLessThanOrEqual(4);
      expect(batherCount(3, 0, g)).toBe(0);
    }
  });
  it('cycles bather acts and keeps bathers in the water', () => {
    const acts = new Set<string>();
    for (let t = 0; t < 40; t += 1) acts.add(batherAct(t, 1).act);
    expect([...acts].sort()).toEqual(['dip', 'pray', 'wash']);
    for (const g of GHATS)
      for (let i = 0; i < 4; i++) {
        const s = batherSlot(g, i);
        expect(Math.abs(s.x)).toBeLessThan(RIVER_HALF_WIDTH);
        expect(Math.abs(s.x)).toBeGreaterThan(RIVER_HALF_WIDTH - 4);
      }
  });
  it('sends boats out at dawn and dusk and keeps them in the river', () => {
    expect(boatOut(6, 0)).toBe(true);
    expect(boatOut(13, 0)).toBe(false);
    expect(boatOut(17, 0)).toBe(true);
    expect(boatOut(17, 3)).toBe(false);
    for (const b of BOATS)
      for (let t = 0; t < 600; t += 25) {
        const p = boatPose(t, b);
        expect(Math.abs(p.x)).toBeLessThan(RIVER_HALF_WIDTH - 5);
        expect(Math.abs(p.z - b.anchorZ)).toBeLessThanOrEqual(6.01);
        expect(p.cast).toBeGreaterThanOrEqual(0);
        expect(p.cast).toBeLessThanOrEqual(1);
      }
  });
  it('drifts garlands downstream (south) and wraps them back to the bank', () => {
    const g = GHATS[0]!;
    const a = garlandPos(10, g, 0, 1);
    const b = garlandPos(20, g, 0, 1);
    expect(b.z).toBeGreaterThan(a.z);
    expect(b.z - a.z).toBeCloseTo(7, 5);
    const wrapped = garlandPos(10 + 140 / 0.7, g, 0, 1);
    expect(wrapped.z).toBeCloseTo(a.z, 3);
    expect(garlandPos(10, g, 2, 0.2).alive).toBe(false);
    expect(garlandPos(10, g, 0, 0.2).alive).toBe(true);
    expect(garlandRate(6)).toBeGreaterThan(garlandRate(14));
    expect(Math.abs(a.x)).toBeLessThan(RIVER_HALF_WIDTH);
  });
});

describe('dawn markets (CL02)', () => {
  it('opens at 04:30, peaks early and closes by 09:00', () => {
    expect(marketEnvelope(4.4)).toBe(0);
    expect(marketEnvelope(6.5)).toBeCloseTo(1, 1);
    expect(marketEnvelope(9.2)).toBe(0);
    expect(marketActivity(12, { kind: 'flower' }).vendors).toBe(0);
    expect(marketActivity(6.5, { kind: 'fish' }).buyers).toBeGreaterThan(3);
    expect(marketActivity(6.5, { kind: 'flower' }).sound).toBeLessThan(0.3);
  });
  it('lays stock out before the crowd and thins buyers in rain', () => {
    expect(marketActivity(4.5, { kind: 'flower' }).stock).toBeGreaterThan(0.5);
    expect(marketActivity(6.5, { kind: 'fish' }, 1).buyers).toBeLessThan(
      marketActivity(6.5, { kind: 'fish' }, 0).buyers,
    );
  });
  it('lays out piles, vendors and buyers around the spot', () => {
    const spot = { id: 'f', kind: 'flower' as const, x: 50, z: 60, heading: 0.7 };
    const L = marketLayout(spot, marketActivity(6.5, spot));
    expect(L.props.length).toBe(5);
    expect(L.props.every((p) => p.kind === 'marigold')).toBe(true);
    expect(L.figures.filter((f) => f.role === 'vendor')).toHaveLength(4);
    for (const f of L.figures) expect(Math.hypot(f.x - 50, f.z - 60)).toBeLessThan(6);
    const fish = marketLayout({ ...spot, kind: 'fish' }, marketActivity(6.5, { kind: 'fish' }));
    expect(fish.props.every((p) => p.kind === 'crate')).toBe(true);
  });
});

describe('animals (CL03)', () => {
  const run = (d: Dog, hour: number, secs: number, dist = 50, speed = 5) => {
    const r = seeded(3);
    for (let t = 0; t < secs; t += 0.25)
      stepDog(d, 0.25, { hour, dist, speed, px: 0, pz: 0, rng: r });
  };
  it('moods follow the day', () => {
    expect(dogMood(13)).toBe('sleepy');
    expect(dogMood(18)).toBe('active');
    expect(dogMood(23)).toBe('calm');
  });
  it('dogs lie asleep at midday', () => {
    const d = makeDog(0, 0, seeded(1));
    run(d, 13, 120);
    expect(d.state).toBe('sleep');
    expect(d.headUp).toBeLessThan(0.1);
  });
  it('dogs wander at dusk but stay near home', () => {
    const d = makeDog(0, 0, seeded(2));
    let moved = 0;
    const r = seeded(9);
    for (let t = 0; t < 240; t += 0.25) {
      const x = d.x;
      stepDog(d, 0.25, { hour: 18, dist: 50, speed: 5, px: 0, pz: 0, rng: r });
      moved += Math.abs(d.x - x);
      expect(Math.hypot(d.x - d.homeX, d.z - d.homeZ)).toBeLessThan(10);
    }
    expect(moved).toBeGreaterThan(5);
  });
  it('a sleeping dog lifts its head and wags when you stop near, then settles again', () => {
    const d = makeDog(0, 0, seeded(1));
    run(d, 13, 120);
    run(d, 13, 3, 4, 0);
    expect(d.state).toBe('alert');
    expect(d.headUp).toBeGreaterThan(0.9);
    expect(d.wag).toBeGreaterThan(0.8);
    expect(d.heading).toBeCloseTo(Math.atan2(0 - d.x, 0 - d.z), 5);
    run(d, 13, 3, 30, 4);
    expect(d.state).not.toBe('alert');
    run(d, 13, 90);
    expect(d.state).toBe('sleep');
  });
  it('passing quickly does not wake the dog', () => {
    const d = makeDog(0, 0, seeded(1));
    run(d, 13, 120);
    run(d, 13, 3, 4, 6);
    expect(d.state).toBe('sleep');
  });
  it('a cow lies on the lane, then gets up and ambles to the kerb and back', () => {
    const c = makeCow({ x: 0, z: 0 }, { x: 3, z: 0 }, 0, seeded(5));
    const r = seeded(4);
    expect(cowBlocking(c)).toBe(true);
    expect(cowHintSpeed(c)).toBeGreaterThan(0);
    const seen = new Set<string>();
    let blockedFor = 0;
    let free = 0;
    for (let t = 0; t < 600; t += 0.25) {
      stepCow(c, 0.25, { threat: Infinity, rng: r });
      seen.add(c.state);
      if (cowBlocking(c)) blockedFor++;
      else free++;
      expect(Math.hypot(c.x - 1.5, c.z)).toBeLessThanOrEqual(1.5 + 1e-6);
    }
    expect([...seen].sort()).toEqual(['grazing', 'lying', 'rising', 'walking']);
    expect(blockedFor).toBeGreaterThan(40);
    expect(free).toBeGreaterThan(40);
  });
  it('a fast vehicle close by makes a lying cow rise early', () => {
    const c = makeCow({ x: 0, z: 0 }, { x: 3, z: 0 }, 0, () => 0.5);
    c.timer = 50;
    stepCow(c, 0.1, { threat: 6, rng: () => 0.5 });
    expect(c.state).toBe('rising');
  });
});

describe('washing lines and balconies (CL04)', () => {
  it('strings a line across the lane with cloths along it', () => {
    const l = washingLine(ROAD, 11);
    expect(Math.hypot(l.ax - l.bx, l.az - l.bz)).toBeCloseTo((3 + 3.2) * 2, 5);
    // The line is across the road (perpendicular to its direction).
    expect(l.ax).toBeCloseTo(l.bx, 5);
    expect(l.y).toBeGreaterThan(6);
    expect(l.cloths.length).toBeGreaterThanOrEqual(5);
    for (const c of l.cloths) {
      expect(c.t).toBeGreaterThan(0);
      expect(c.t).toBeLessThan(1);
    }
    expect(washingLine(ROAD, 11)).toEqual(l);
    expect(washingLine(ROAD, 12)).not.toEqual(l);
  });
  it('hangs washing out on dry days only', () => {
    expect(laundryOut(10, 0)).toBe(true);
    expect(laundryOut(10, 0.5)).toBe(false);
    expect(laundryOut(22, 0)).toBe(false);
    expect(clothSway(12, 0.8)).toBeGreaterThan(clothSway(12, 0));
  });
  it('puts balconies outside the lane, facing it', () => {
    const s = balconySlot(ROAD, 1);
    expect(Math.abs(s.z - ROAD.z)).toBeCloseTo(ROAD.half + 1.9, 5);
    // Facing back towards the road centre.
    expect(Math.cos(s.heading) * (ROAD.z - s.z)).toBeGreaterThan(0);
    const o = balconySlot(ROAD, -1);
    expect(Math.sign(o.z - ROAD.z)).toBe(-Math.sign(s.z - ROAD.z));
  });
  it('balcony people water plants, wave at passers-by and are indoors at night or in rain', () => {
    expect(balconyAct(8, 0, 0, false)).toBe('water');
    expect(balconyAct(8, 0, 0, true)).toBe('wave');
    expect(balconyAct(12, 0, 1, false)).toBeNull();
    expect(balconyAct(12, 0, 2, false)).toBe('rest');
    expect(balconyAct(23, 0, 0, true)).toBeNull();
    expect(balconyAct(8, 0.8, 0, true)).toBeNull();
  });
});

describe('dawn walkers and yoga (CL05)', () => {
  it('runs only 05:00-07:30', () => {
    expect(maidanPlan(4.5, 0)).toEqual({ yoga: 0, joggers: 0, walkers: 0 });
    expect(maidanPlan(7.9, 0).yoga).toBe(0);
    const p = maidanPlan(6.2, 0);
    expect(p.yoga).toBeGreaterThanOrEqual(3);
    expect(p.yoga).toBeLessThanOrEqual(6);
    expect(p.joggers).toBeGreaterThan(0);
    expect(maidanPlan(6.2, 0.9).yoga).toBe(0);
  });
  it('the group flows through poses together', () => {
    const seen = new Set<string>();
    for (let t = 0; t < 60; t += 1) seen.add(yogaPose(t, 0).pose);
    expect(seen.size).toBeGreaterThanOrEqual(4);
    expect(yogaPose(20, 0).pose).toBe(yogaPose(20.1, 1).pose);
  });
  it('seats the group in a circle facing the middle', () => {
    for (let i = 0; i < 5; i++) {
      const s = yogaSlot(100, 100, i, 5);
      expect(Math.hypot(s.x - 100, s.z - 100)).toBeCloseTo(3.2, 5);
      expect(Math.sin(s.heading) * (100 - s.x) + Math.cos(s.heading) * (100 - s.z)).toBeGreaterThan(
        3,
      );
    }
  });
  it('loops the rectangle path continuously with joggers faster than walkers', () => {
    const per = 2 * (60 + 40);
    const a = rectLoop(0, 0, 30, 20, 0);
    const b = rectLoop(0, 0, 30, 20, per);
    expect(a.x).toBeCloseTo(b.x, 5);
    expect(a.z).toBeCloseTo(b.z, 5);
    for (let s = 0; s < per; s += 3) {
      const p = rectLoop(0, 0, 30, 20, s);
      expect(Math.max(Math.abs(p.x) - 30, Math.abs(p.z) - 20)).toBeCloseTo(0, 5);
    }
    expect(loopDistance(100, 0, true, per)).not.toBeCloseTo(loopDistance(100, 0, false, per));
  });
});

describe('monsoon waterlogging (CL06)', () => {
  const low = { lowness: 1 };
  const high = { lowness: 0.5 };
  it('is dry when the ground is dry', () => {
    expect(waterDepth(0, 0, low)).toBe(0);
    expect(waterDepth(0.3, 0.3, low)).toBe(0);
  });
  it('low spots flood sooner and deeper than higher ones', () => {
    expect(waterDepth(0.35, 0.55, low)).toBeGreaterThan(waterDepth(0.35, 0.55, high));
    expect(waterDepth(1, 1, low)).toBeGreaterThan(waterDepth(1, 1, high));
    expect(waterDepth(1, 1, low)).toBeLessThanOrEqual(0.4);
  });
  it('drains as the ground dries after the rain stops', () => {
    expect(waterDepth(0, 0.75, low)).toBeLessThan(waterDepth(0, 1, low));
    expect(waterDepth(0, 1, low)).toBeGreaterThan(0.1);
  });
  it('slows vehicles and reduces grip with depth, never to a standstill', () => {
    expect(speedFactor(0)).toBe(1);
    expect(speedFactor(0.4)).toBeCloseTo(0.45, 5);
    expect(tractionFactor(0.4)).toBeCloseTo(0.5, 5);
    expect(wadeDrag(0)).toBe(0);
    expect(wadeDrag(0.4)).toBeGreaterThan(wadeDrag(0.1));
    expect(trafficWadeSpeed(0)).toBe(9);
    expect(trafficWadeSpeed(0.4)).toBeGreaterThanOrEqual(2.5);
    expect(trafficWadeSpeed(0.4)).toBeLessThan(trafficWadeSpeed(0.1));
    expect(depthFrac(2)).toBe(1);
  });
  it('litter and drain overflow only in heavy rain', () => {
    expect(litterAmount(0.3, 1)).toBe(0);
    expect(litterAmount(0.95, 1)).toBeCloseTo(1, 1);
    expect(litterAmount(0.95, 0.2)).toBe(0);
  });
  it('knows whether a point is in the water', () => {
    const s = floodSpotFrom(ROAD, 0.8);
    expect(inFlood(10, 20, s)).toBe(true);
    expect(inFlood(10, 20 + 5.5, s)).toBe(true);
    expect(inFlood(10 + 9, 20, s)).toBe(false);
    expect(inFlood(10, 20 + 7, s)).toBe(false);
  });
});

describe('placement', () => {
  it('picks well-spread spots deterministically', () => {
    const samples: RoadSample[] = [];
    for (let i = 0; i < 200; i++)
      samples.push({ x: i * 10, z: 0, tx: 1, tz: 0, half: i % 2 ? 3 : 6 });
    const a = pickSpots(samples, { maxHalf: 3.4, minGap: 100, max: 6, rng: seeded(1) });
    const b = pickSpots(samples, { maxHalf: 3.4, minGap: 100, max: 6, rng: seeded(1) });
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThan(3);
    expect(a.every((s) => s.half <= 3.4)).toBe(true);
    for (let i = 0; i < a.length; i++)
      for (let j = i + 1; j < a.length; j++)
        expect(Math.abs(a[i]!.x - a[j]!.x)).toBeGreaterThanOrEqual(100);
    void rng;
  });
});
