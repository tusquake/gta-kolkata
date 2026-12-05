import { describe, expect, it } from 'vitest';
import {
  FAIR_CENTER,
  FairQuest,
  HALKHATA_FACTOR,
  TREATS,
  fairOpen,
  halkhataFactor,
  isFairDay,
  stallLayout,
} from './boishakhFair';

describe('fair dates', () => {
  it('runs on 14 and 15 April only', () => {
    expect(isFairDay({ month: 4, day: 14 })).toBe(true);
    expect(isFairDay({ month: 4, day: 15 })).toBe(true);
    expect(isFairDay({ month: 4, day: 13 })).toBe(false);
    expect(isFairDay({ month: 5, day: 14 })).toBe(false);
  });
  it('opens by day, closed at night', () => {
    const d = { year: 2026, month: 4, day: 14, hour: 12 };
    expect(fairOpen(d)).toBe(true);
    expect(fairOpen({ ...d, hour: 7 })).toBe(false);
    expect(fairOpen({ ...d, hour: 22.5 })).toBe(false);
    expect(fairOpen({ ...d, day: 20 })).toBe(false);
  });
  it('gives the halkhata discount on fair days', () => {
    expect(halkhataFactor({ month: 4, day: 15 })).toBe(HALKHATA_FACTOR);
    expect(halkhataFactor({ month: 6, day: 1 })).toBe(1);
  });
});

describe('layout', () => {
  it('has five treats near the fair ground and stalls on both rows', () => {
    expect(TREATS).toHaveLength(5);
    for (const t of TREATS)
      expect(Math.hypot(t.at.x - FAIR_CENTER.x, t.at.z - FAIR_CENTER.z)).toBeLessThan(50);
    const rows = new Set(stallLayout().map((s) => s.row));
    expect(rows.size).toBe(2);
    expect(stallLayout()).toHaveLength(20);
  });
});

describe('FairQuest', () => {
  it('collects five treats once each, then pays once', () => {
    const q = new FairQuest();
    q.syncYear(2026);
    expect(q.claim()).toBe(false);
    for (const t of TREATS) {
      expect(q.treatAt(t.at.x, t.at.z)?.id).toBe(t.id);
      expect(q.collect(t.id)).toBe(true);
      expect(q.collect(t.id)).toBe(false);
      expect(q.treatAt(t.at.x, t.at.z)).toBeNull();
    }
    expect(q.complete).toBe(true);
    expect(q.claim()).toBe(true);
    expect(q.claim()).toBe(false);
  });
  it('resets on a new year and round-trips through JSON', () => {
    const q = new FairQuest();
    q.syncYear(2026);
    q.collect('jilipi');
    const copy = new FairQuest();
    copy.restore(JSON.parse(JSON.stringify(q)));
    expect(copy.has('jilipi')).toBe(true);
    copy.syncYear(2026);
    expect(copy.collected).toBe(1);
    copy.syncYear(2027);
    expect(copy.collected).toBe(0);
  });
  it('ignores junk and unknown treats', () => {
    const q = new FairQuest();
    q.restore({ year: 'x' });
    q.restore(null);
    q.restore({ year: 2026, collected: ['nope', 5, 'pantua'] });
    expect(q.collected).toBe(1);
    expect(q.collect('nope')).toBe(false);
  });
  it('finds the nearest uncollected treat', () => {
    const q = new FairQuest();
    q.syncYear(1);
    expect(q.nearest(FAIR_CENTER.x - 40, FAIR_CENTER.z)?.id).toBe('jilipi');
    q.collect('jilipi');
    expect(q.nearest(FAIR_CENTER.x - 40, FAIR_CENTER.z)?.id).toBe('pantua');
  });
});
