import { describe, expect, it } from 'vitest';
import { canOvertake, passDistance, type OvertakeInput } from '../npc/overtake';
import { BUS_STOP_DEFS, BusRide, busFare, isStanding, riderView } from './busRoute';
import {
  SIGNAL_PERIOD,
  handSignalFine,
  pickPoliceCrossings,
  policeOnDuty,
  ranHandSignal,
  signalAt,
  signalToLight,
} from './handSignal';
import { DOUBLE_WINDOW, HornClassifier, LONG_PRESS, hornEffect, type HornKind } from './horn';
import {
  announcement,
  dwellSeconds,
  etaLabel,
  etaMinutes,
  headwayMinutes,
  nextScheduled,
  pingPongEta,
  TRAM_PLACES,
} from './timetable';
import {
  TowJob,
  TOW_MAX,
  arrivalSeconds,
  dist,
  nearestSite,
  towFare,
  towOffer,
  type TowCheck,
} from './towing';

describe('bus stops and fares', () => {
  it('defines six unique stops on avenue edges', () => {
    expect(BUS_STOP_DEFS).toHaveLength(6);
    expect(new Set(BUS_STOP_DEFS.map((s) => s.id)).size).toBe(6);
    for (const s of BUS_STOP_DEFS) expect(s.name.hi).toMatch(/[ऀ-ॿ]/);
  });
  it('charges Rs10-25 by stops ridden', () => {
    expect(busFare(0)).toBe(10);
    expect(busFare(1)).toBe(10);
    expect(busFare(2)).toBe(15);
    expect(busFare(3)).toBe(20);
    expect(busFare(9)).toBe(25);
  });
  it('seats you off-peak and makes you stand at rush hour', () => {
    expect(isStanding(9)).toBe(true);
    expect(isStanding(14)).toBe(false);
    expect(riderView(true).eye).toBeGreaterThan(riderView(false).eye);
  });
  it('announces approach, arrival and departure and counts stops', () => {
    const r = new BusRide(0);
    expect(r.update(0, 1, 200)).toBeNull(); // still standing at the boarding stop
    expect(r.update(-1, 1, 300)).toEqual({ kind: 'depart', stop: 0 });
    expect(r.update(-1, 1, 250)).toBeNull();
    expect(r.update(-1, 1, 30)).toEqual({ kind: 'approach', stop: 1 });
    expect(r.update(-1, 1, 20)).toBeNull(); // only once
    expect(r.update(1, 2, 0)).toEqual({ kind: 'arrive', stop: 1 });
    expect(r.stopsRidden).toBe(1);
    expect(r.fare).toBe(10);
  });
  it('collects no more than the passenger has', () => {
    const r = new BusRide(0);
    r.stopsRidden = 3;
    expect(r.collect(100)).toBe(20);
    expect(r.collect(12)).toBe(12);
    expect(r.collect(-5)).toBe(0);
  });
});

describe('timetables', () => {
  it('is frequent at rush hour and sparse late', () => {
    for (const mode of ['tram', 'bus'] as const) {
      expect(headwayMinutes(9, mode)).toBeLessThan(headwayMinutes(14, mode));
      expect(headwayMinutes(14, mode)).toBeLessThan(headwayMinutes(2, mode));
    }
  });
  it('waits longer at stops when service is sparse', () => {
    expect(dwellSeconds(2, 'bus')).toBeGreaterThan(dwellSeconds(9, 'bus'));
    expect(dwellSeconds(9, 'tram')).toBeGreaterThanOrEqual(5);
  });
  it('computes the next scheduled departure', () => {
    expect(nextScheduled(0, 10)).toBe(0);
    expect(nextScheduled(3, 10)).toBe(7);
    expect(nextScheduled(13, 10, 2)).toBe(9);
    expect(nextScheduled(-1, 10)).toBe(1);
  });
  it('rounds the ETA up to whole minutes', () => {
    expect(etaMinutes(2)).toBe(0);
    expect(etaMinutes(20)).toBe(1);
    expect(etaMinutes(61)).toBe(2);
  });
  it('predicts a shuttle tram, including the trip to the end and back', () => {
    expect(pingPongEta(100, 1, 200, 88, 412, 10)).toBeCloseTo(10);
    // The stop is behind: run to 412, then come back to 200.
    expect(pingPongEta(300, 1, 200, 88, 412, 10)).toBeCloseTo((112 + 212) / 10);
    expect(pingPongEta(300, -1, 200, 88, 412, 10)).toBeCloseTo(10);
  });
  it('words the ETA in both languages', () => {
    expect(etaLabel(3, 'bus').en).toBe('Next bus in 3 min');
    expect(etaLabel(3, 'bus').bn).toContain('3');
    expect(etaLabel(0, 'tram').en).toBe('Tram is here');
    expect(etaLabel(null, 'tram').en).toContain('No tram');
  });
  it('builds Bengali and Hindi announcements naming the stop', () => {
    const a = announcement('next', BUS_STOP_DEFS[0]!.name);
    expect(a.bengaliScript).toContain(BUS_STOP_DEFS[0]!.name.bn);
    expect(a.hindiScript).toContain(BUS_STOP_DEFS[0]!.name.hi);
    const t = announcement('tram-arrive', TRAM_PLACES[1]!);
    expect(t.englishMeaning).toContain('Park Street');
    expect(announcement('arrive', TRAM_PLACES[0]!).romanised).toContain('Moydan');
  });
});

describe('police hand signals', () => {
  it('cycles go, slow, stop over its period', () => {
    expect(signalAt(0, 0)).toBe('go');
    expect(signalAt(16.5, 0)).toBe('slow');
    expect(signalAt(20, 0)).toBe('stop');
    expect(signalAt(SIGNAL_PERIOD, 0)).toBe('go');
    expect(signalAt(-1, 0)).toBe('stop');
  });
  it('maps signals to light colours', () => {
    expect(signalToLight('go')).toBe('green');
    expect(signalToLight('slow')).toBe('yellow');
    expect(signalToLight('stop')).toBe('red');
  });
  it('is on duty only at the rushes', () => {
    expect(policeOnDuty(9)).toBe(true);
    expect(policeOnDuty(18)).toBe(true);
    expect(policeOnDuty(13)).toBe(false);
    expect(policeOnDuty(23)).toBe(false);
  });
  it('picks at most six wide-avenue crossings', () => {
    const cs = Array.from({ length: 10 }, (_, i) => ({ index: i, half: i % 2 ? 3 : 7 }));
    expect(pickPoliceCrossings(cs)).toEqual([0, 2, 4, 6, 8]);
    expect(pickPoliceCrossings(cs, 2)).toEqual([0, 2]);
    expect(pickPoliceCrossings([{ index: 1, half: 3 }])).toEqual([]);
  });
  const base = {
    prevAlong: -1,
    along: 1,
    lateral: 0,
    half: 7,
    speedKmh: 30,
    signal: 'stop' as const,
    prevSignal: 'stop' as const,
  };
  it('fines running a stop signal only', () => {
    expect(ranHandSignal(base)).toBe(true);
    expect(ranHandSignal({ ...base, signal: 'go' })).toBe(false);
    expect(ranHandSignal({ ...base, prevSignal: 'slow' })).toBe(false);
    expect(ranHandSignal({ ...base, speedKmh: 3 })).toBe(false);
    expect(ranHandSignal({ ...base, along: -0.5 })).toBe(false);
    expect(handSignalFine(30)).toBeGreaterThanOrEqual(100);
    expect(handSignalFine(30)).toBeLessThanOrEqual(500);
  });
});

describe('horn language', () => {
  /** Runs a script of [time, down] frames and returns the events with their times. */
  function run(frames: [number, boolean][]): [number, HornKind][] {
    const c = new HornClassifier();
    const out: [number, HornKind][] = [];
    for (const [t, d] of frames) {
      const e = c.update(d, t);
      if (e) out.push([t, e]);
    }
    return out;
  }
  it('a short press is a tap', () => {
    expect(
      run([
        [0, true],
        [0.1, false],
        [1, false],
      ]),
    ).toEqual([[0, 'tap']]);
  });
  it('a held press becomes a long honk once, after the threshold', () => {
    const frames: [number, boolean][] = [];
    for (let t = 0; t <= 1; t += 0.05) frames.push([t, true]);
    frames.push([1.1, false]);
    const ev = run(frames);
    expect(ev.map((e) => e[1])).toEqual(['tap', 'long']);
    expect(ev[1]![0]).toBeGreaterThanOrEqual(LONG_PRESS);
  });
  it('two quick taps are a double', () => {
    const ev = run([
      [0, true],
      [0.08, false],
      [0.25, true],
      [0.33, false],
    ]);
    expect(ev.map((e) => e[1])).toEqual(['tap', 'double']);
  });
  it('a second tap after the window is just another tap', () => {
    const ev = run([
      [0, true],
      [0.08, false],
      [0.08 + DOUBLE_WINDOW + 0.2, true],
      [1, false],
    ]);
    expect(ev.map((e) => e[1])).toEqual(['tap', 'tap']);
  });
  it('a third quick press is not a second double', () => {
    const ev = run([
      [0, true],
      [0.06, false],
      [0.2, true],
      [0.26, false],
      [0.4, true],
      [0.46, false],
    ]);
    expect(ev.map((e) => e[1])).toEqual(['tap', 'double', 'tap']);
  });
  it('ignores presses inside the cooldown (spam guard)', () => {
    const ev = run([
      [0, true],
      [0.03, false],
      [0.05, true],
      [0.08, false],
    ]);
    expect(ev).toHaveLength(1);
  });
  it('rate-limits the chaos effect of long honks', () => {
    const c = new HornClassifier();
    expect(c.longEffectReady(10)).toBe(true);
    expect(c.longEffectReady(10.5)).toBe(false);
    expect(c.longEffectReady(12)).toBe(true);
  });
  it('only long honks cause chaos and startle pedestrians', () => {
    expect(hornEffect('tap').chaos).toBe(0);
    expect(hornEffect('tap').startle).toBe(false);
    expect(hornEffect('double').chaos).toBe(0);
    expect(hornEffect('long').chaos).toBeGreaterThan(0);
    expect(hornEffect('long').startle).toBe(true);
    expect(hornEffect('double').carRadius).toBeGreaterThan(0);
  });
});

describe('towing', () => {
  const ok: TowCheck = {
    hasVehicle: true,
    tankEmpty: true,
    damage: 0,
    money: 500,
    fare: 100,
    jobActive: false,
  };
  it('prices by distance with a cap', () => {
    expect(towFare(0)).toBe(60);
    expect(towFare(100)).toBe(80);
    expect(towFare(1e6)).toBe(TOW_MAX);
    expect(towFare(500)).toBeGreaterThan(towFare(100));
  });
  it('is only offered for a breakdown, with a vehicle and the money', () => {
    expect(towOffer(ok).enabled).toBe(true);
    expect(towOffer({ ...ok, tankEmpty: false, damage: 80 }).enabled).toBe(true);
    expect(towOffer({ ...ok, hasVehicle: false }).enabled).toBe(false);
    expect(towOffer({ ...ok, tankEmpty: false }).enabled).toBe(false);
    expect(towOffer({ ...ok, money: 10 }).enabled).toBe(false);
    expect(towOffer({ ...ok, jobActive: true }).enabled).toBe(false);
    expect(towOffer({ ...ok, hasVehicle: false }).reason).not.toBe('');
  });
  it('finds the nearest site and bounds the arrival time', () => {
    const s = [
      { x: 0, z: 100 },
      { x: 10, z: 10 },
    ];
    expect(nearestSite({ x: 0, z: 0 }, s)).toBe(s[1]);
    expect(nearestSite({ x: 0, z: 0 }, [])).toBeNull();
    expect(arrivalSeconds(1)).toBe(6);
    expect(arrivalSeconds(1e5)).toBe(30);
  });
  it('drives the whole job: arrive, hook, drag to the site, service, leave', () => {
    const car = { x: 0, z: 0 };
    const site = { x: 120, z: 40 };
    const job = new TowJob(car, site, 0.6);
    expect(job.phase).toBe('arriving');
    const phases = new Set<string>();
    let serviced = false;
    for (let i = 0; i < 20000 && job.active; i++) {
      if (job.step(0.05)) serviced = true;
      phases.add(job.phase);
    }
    expect([...phases]).toEqual(
      expect.arrayContaining(['hooking', 'dragging', 'servicing', 'leaving', 'done']),
    );
    expect(serviced).toBe(true);
    // The towed car ends up on the site.
    expect(dist(job.car, site)).toBeLessThan(1.5);
  });
  it('keeps the dragged vehicle behind the truck while towing', () => {
    const job = new TowJob({ x: 0, z: 0 }, { x: 0, z: 200 }, Math.PI);
    while (job.phase !== 'dragging') job.step(0.05);
    for (let i = 0; i < 40; i++) job.step(0.05);
    expect(dist(job.car, job.truck)).toBeCloseTo(6.5, 1);
  });
});

describe('overtaking decision', () => {
  const clear: OvertakeInput = {
    ownSpeed: 10,
    obstacleSpeed: 4,
    gap: 8,
    ownLength: 4.5,
    obstacleLength: 2,
    oncomingGap: Infinity,
    oncomingSpeed: 0,
    lightAhead: Infinity,
    roadHalf: 7,
    yielding: false,
  };
  it('overtakes a slow road user when the other lane is clear', () => {
    expect(canOvertake(clear)).toBe(true);
  });
  it('queues when an oncoming car is close, and goes when it is far', () => {
    expect(canOvertake({ ...clear, oncomingGap: 40, oncomingSpeed: 9 })).toBe(false);
    expect(canOvertake({ ...clear, oncomingGap: 400, oncomingSpeed: 9 })).toBe(true);
  });
  it('needs a real speed advantage and a sensible gap', () => {
    expect(canOvertake({ ...clear, obstacleSpeed: 9 })).toBe(false);
    expect(canOvertake({ ...clear, gap: 40 })).toBe(false);
    expect(canOvertake({ ...clear, gap: 0.5 })).toBe(false);
  });
  it('does not overtake into a signal, on a narrow road or while yielding', () => {
    expect(canOvertake({ ...clear, lightAhead: 20 })).toBe(false);
    expect(canOvertake({ ...clear, lightAhead: 200 })).toBe(true);
    expect(canOvertake({ ...clear, roadHalf: 2 })).toBe(false);
    expect(canOvertake({ ...clear, yielding: true })).toBe(false);
  });
  it('keeps a margin: the pass is longer than both vehicles', () => {
    expect(passDistance(8, 4.5, 2)).toBeGreaterThan(8 + 4.5 + 2);
  });
});
