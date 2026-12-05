import { describe, expect, it } from 'vitest';
import {
  ARRIVE_RADIUS,
  ERRAND_MAX_DIST,
  ERRAND_MIN_DIST,
  OFFER_COOLDOWN,
  OFFER_SECONDS,
  ErrandState,
  generateErrand,
  seeded,
  type Place,
  type Stall,
} from './errands';

const giver = { x: 0, z: 0 };
const stalls: Stall[] = [
  { x: 80, z: 0, type: 0 },
  { x: 0, z: 120, type: 0 },
  { x: -90, z: 40, type: 1 },
  { x: 500, z: 0, type: 0 },
  { x: 10, z: 10, type: 0 },
];
const places: Place[] = [
  { id: 'a', name: { bn: 'ক', en: 'Alpha' }, x: 150, z: 60 },
  { id: 'far', name: { bn: 'খ', en: 'Far' }, x: 900, z: 0 },
];

describe('seeded', () => {
  it('is deterministic and in [0,1)', () => {
    const a = seeded(5);
    const b = seeded(5);
    for (let i = 0; i < 20; i++) {
      const v = a();
      expect(v).toBe(b());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('generateErrand', () => {
  it('is deterministic by seed', () => {
    expect(generateErrand(42, giver, stalls, places)).toEqual(
      generateErrand(42, giver, stalls, places),
    );
  });
  it('covers every kind across seeds and keeps targets in range', () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed < 80; seed++) {
      const e = generateErrand(seed, giver, stalls, places)!;
      expect(e).not.toBeNull();
      kinds.add(e.kind);
      const first = e.stops[0]!;
      const d = Math.hypot(first.x - giver.x, first.z - giver.z);
      expect(d).toBeGreaterThanOrEqual(ERRAND_MIN_DIST);
      expect(d).toBeLessThanOrEqual(ERRAND_MAX_DIST);
      expect(e.reward).toBeGreaterThanOrEqual(30);
      expect(e.reward).toBeLessThanOrEqual(120);
      expect(e.timeLimit).toBeGreaterThan(100);
      if (e.kind !== 'message') {
        expect(e.stops).toHaveLength(2);
        expect(e.stops[1]).toMatchObject({ action: 'deliver', x: giver.x, z: giver.z });
      }
    }
    expect(kinds).toEqual(new Set(['fetch-cha', 'fetch-sweets', 'message']));
  });
  it('returns null when nothing is in range', () => {
    expect(generateErrand(1, giver, [{ x: 5, z: 5, type: 0 }], [])).toBeNull();
  });
});

describe('ErrandState', () => {
  const tea = generateErrand(1, giver, [{ x: 80, z: 0, type: 0 }], [])!;

  const fresh = () => {
    const s = new ErrandState();
    s.cooldown = 0;
    return s;
  };

  it('allows only one errand at a time', () => {
    const s = fresh();
    expect(s.offer(tea)).toBe(true);
    expect(s.offer(tea)).toBe(false);
    s.accept();
    expect(s.phase).toBe('active');
    expect(s.offer(tea)).toBe(false);
  });
  it('waits for a cooldown after the start', () => {
    const s = new ErrandState();
    expect(s.offer(tea)).toBe(false);
    s.update(OFFER_COOLDOWN, giver);
    expect(s.offer(tea)).toBe(true);
  });
  it('an unanswered offer lapses', () => {
    const s = fresh();
    s.offer(tea);
    expect(s.update(OFFER_SECONDS + 1, giver)).toEqual([{ type: 'declined' }]);
    expect(s.phase).toBe('idle');
  });
  it('declining returns to idle with a cooldown', () => {
    const s = fresh();
    s.offer(tea);
    expect(s.decline()).toEqual({ type: 'declined' });
    expect(s.phase).toBe('idle');
    expect(s.offer(tea)).toBe(false);
  });
  it('runs pickup then delivery and completes once', () => {
    const s = fresh();
    s.offer(tea);
    s.accept();
    expect(s.target).toMatchObject({ action: 'pickup' });
    expect(s.update(1, { x: 40, z: 0 })).toEqual([]);
    const ev = s.update(1, { x: 80 - ARRIVE_RADIUS + 0.1, z: 0 });
    expect(ev[0]).toMatchObject({ type: 'stage', index: 0 });
    expect(s.target).toMatchObject({ action: 'deliver' });
    const done = s.update(1, giver);
    expect(done).toEqual([{ type: 'complete', errand: tea }]);
    expect(s.phase).toBe('idle');
    expect(s.completed).toBe(1);
    expect(s.update(1, giver)).toEqual([]);
  });
  it('fails when time runs out and can be abandoned', () => {
    const s = fresh();
    s.offer(tea);
    s.accept();
    const ev = s.update(tea.timeLimit + 1, { x: 300, z: 300 });
    expect(ev).toEqual([{ type: 'failed', errand: tea }]);
    const t = fresh();
    t.offer(tea);
    t.accept();
    expect(t.abandon()).toEqual({ type: 'failed', errand: tea });
    expect(t.abandon()).toBeNull();
  });
  it('accept and decline do nothing when nothing is offered', () => {
    const s = fresh();
    expect(s.accept()).toBeNull();
    expect(s.decline()).toBeNull();
  });
});
