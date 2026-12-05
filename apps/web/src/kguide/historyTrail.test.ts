import { describe, expect, it } from 'vitest';
import { siteById } from '../world/landmarkSites';
import { HistoryTrail, TRAIL_STOPS } from './historyTrail';

describe('trail data', () => {
  it('has ten distinct landmarks that exist, with bilingual cards', () => {
    expect(TRAIL_STOPS).toHaveLength(10);
    expect(new Set(TRAIL_STOPS.map((t) => t.id)).size).toBe(10);
    for (const t of TRAIL_STOPS) {
      expect(siteById(t.id), t.id).toBeDefined();
      expect(t.card.en.length).toBeGreaterThan(40);
      expect(t.card.bn).toMatch(/[ঀ-৿]/);
    }
  });
});

describe('HistoryTrail', () => {
  const siteOf = (id: string) => {
    const s = siteById(id);
    return s ? { x: s.x, z: s.z, radius: 10 } : undefined;
  };
  it('only counts stops in order', () => {
    const t = new HistoryTrail();
    expect(t.visit('kalighat-temple')).toBe(false);
    expect(t.next()?.id).toBe(TRAIL_STOPS[0]!.id);
    expect(t.visit(TRAIL_STOPS[0]!.id)).toBe(true);
    expect(t.visit(TRAIL_STOPS[0]!.id)).toBe(false);
    expect(t.visited).toBe(1);
  });
  it('detects arrival at the next stop only', () => {
    const t = new HistoryTrail();
    const first = siteById(TRAIL_STOPS[0]!.id)!;
    const second = siteById(TRAIL_STOPS[1]!.id)!;
    expect(t.check(second.x, second.z, siteOf)).toBeNull();
    expect(t.check(first.x, first.z, siteOf)?.id).toBe(first.id);
  });
  it('completes, pays once and persists', () => {
    const t = new HistoryTrail();
    for (const s of TRAIL_STOPS) t.visit(s.id);
    expect(t.complete).toBe(true);
    expect(t.next()).toBeNull();
    expect(t.check(0, 0, siteOf)).toBeNull();
    expect(t.claim()).toBe(true);
    expect(t.claim()).toBe(false);
    const r = new HistoryTrail();
    r.restore(JSON.parse(JSON.stringify(t)));
    expect(r.complete).toBe(true);
    expect(r.rewarded).toBe(true);
  });
  it('clamps junk saves', () => {
    const t = new HistoryTrail();
    t.restore({ visited: 99 });
    expect(t.visited).toBe(10);
    t.restore({ visited: -4 });
    expect(t.visited).toBe(0);
    t.restore({ visited: 'x' });
    expect(t.visited).toBe(0);
    t.restore(null);
  });
});
