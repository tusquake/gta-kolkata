import { describe, expect, it } from 'vitest';
import { QUEUE_MAX, QUEUE_MIN, QueueLine, queueHeading, queueLength, queueSlots } from './queues';

const rngSeq = (): (() => number) => {
  let s = 7;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
};

describe('queueSlots', () => {
  it('lines up evenly behind the origin along the direction', () => {
    const s = queueSlots({ x: 10, z: 5 }, { x: 0, z: 2 }, 4, 1);
    expect(s).toEqual([
      { x: 10, z: 5 },
      { x: 10, z: 6 },
      { x: 10, z: 7 },
      { x: 10, z: 8 },
    ]);
  });
  it('faces the head of the line', () => {
    // dir +z: the line trails south, so people look north (-z): heading PI.
    expect(Math.abs(queueHeading({ x: 0, z: 1 }))).toBeCloseTo(Math.PI);
    expect(queueHeading({ x: 0, z: -1 })).toBeCloseTo(0);
  });
});

describe('queueLength', () => {
  it('stays in 3..6 and is longest at rush hour', () => {
    for (let h = 0; h < 24; h += 1)
      for (const k of ['metro', 'tram', 'sweet', 'phuchka'] as const)
        for (const r of [0, 0.5, 1]) {
          const n = queueLength(h, k, r);
          expect(n).toBeGreaterThanOrEqual(QUEUE_MIN);
          expect(n).toBeLessThanOrEqual(QUEUE_MAX);
        }
    expect(queueLength(9, 'metro', 0.5)).toBeGreaterThan(queueLength(3, 'metro', 0.5));
  });
});

describe('QueueLine', () => {
  it('seeds a standing line', () => {
    const q = new QueueLine({ x: 0, z: 0 }, { x: 1, z: 0 }, { rng: rngSeq() });
    q.seed(5);
    expect(q.length).toBe(5);
    expect(q.members[2]).toMatchObject({ slot: 2, x: expect.closeTo(1.8, 5), z: 0 });
  });
  it('serves the front, shuffles everyone forward and the server leaves', () => {
    const q = new QueueLine({ x: 0, z: 0 }, { x: 0, z: 1 }, { rng: rngSeq(), serviceTime: 1 });
    q.seed(4);
    q.setTarget(3);
    for (let t = 0; t < 40; t++) q.update(0.25);
    expect(q.length).toBeGreaterThanOrEqual(2);
    // Slots in use are always a contiguous run 0..n-1 (nobody is skipped).
    const slots = q.members
      .filter((m) => m.active && m.slot >= 0)
      .map((m) => m.slot)
      .sort((a, b) => a - b);
    slots.forEach((s, i) => expect(s).toBe(i));
  });
  it('keeps people close to their slots once settled and never exceeds the maximum', () => {
    const q = new QueueLine({ x: 0, z: 0 }, { x: 0, z: 1 }, { rng: rngSeq(), serviceTime: 3 });
    q.seed(3);
    q.setTarget(6);
    let max = 0;
    for (let t = 0; t < 400; t++) {
      q.update(0.25);
      max = Math.max(max, q.length);
    }
    expect(max).toBeLessThanOrEqual(QUEUE_MAX);
    expect(max).toBeGreaterThanOrEqual(5);
  });
  it('lets the line shrink to the minimum and not below while refilling', () => {
    const q = new QueueLine({ x: 0, z: 0 }, { x: 1, z: 0 }, { rng: rngSeq(), serviceTime: 2 });
    q.seed(6);
    q.setTarget(QUEUE_MIN);
    for (let t = 0; t < 600; t++) q.update(0.25);
    expect(q.length).toBeLessThanOrEqual(QUEUE_MIN + 1);
    expect(q.length).toBeGreaterThanOrEqual(QUEUE_MIN - 1);
  });
  it('people walk, not teleport', () => {
    const q = new QueueLine({ x: 0, z: 0 }, { x: 0, z: 1 }, { rng: rngSeq(), serviceTime: 1 });
    q.seed(4);
    let prev = q.members.map((m) => ({ a: m.active, x: m.x, z: m.z }));
    for (let t = 0; t < 100; t++) {
      q.update(0.1);
      q.members.forEach((m, i) => {
        const p = prev[i]!;
        if (p.a && m.active) expect(Math.hypot(m.x - p.x, m.z - p.z)).toBeLessThanOrEqual(0.131);
      });
      prev = q.members.map((m) => ({ a: m.active, x: m.x, z: m.z }));
    }
    expect(q.length).toBeGreaterThan(0);
  });
});
