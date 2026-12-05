import { describe, expect, it } from 'vitest';
import hi from '../dialogue/dialoguesHi.json';
import { loadDialogues } from '../dialogue/types';
import {
  DEED_CONTEXT,
  DEED_LIFETIME,
  DeedWatcher,
  GossipLog,
  MAX_DEEDS,
  type DeedType,
} from './gossip';

describe('GossipLog', () => {
  it('starts empty and says nothing', () => {
    const g = new GossipLog();
    expect(g.pick(0, 0.5)).toBeNull();
    expect(g.recent(0)).toEqual([]);
  });
  it('remembers deeds newest first and refreshes repeats', () => {
    const g = new GossipLog();
    g.record('race', 10);
    g.record('fought', 20);
    g.record('race', 30);
    expect(g.recent(31).map((d) => d.type)).toEqual(['race', 'fought']);
    expect(g.size).toBe(2);
  });
  it('forgets deeds after their lifetime', () => {
    const g = new GossipLog();
    g.record('fought', 0);
    expect(g.recent(DEED_LIFETIME.fought - 1)).toHaveLength(1);
    expect(g.recent(DEED_LIFETIME.fought + 1)).toHaveLength(0);
    expect(g.pick(DEED_LIFETIME.fought + 1, 0)).toBeNull();
  });
  it('picks a context matching a recent deed, favouring the newest, without immediate repeats', () => {
    const g = new GossipLog();
    g.record('mission', 0);
    g.record('arrested', 5);
    expect(g.pick(6, 0)).toBe('gossip-arrested');
    expect(g.pick(6, 0)).toBe('gossip-mission');
    const only = new GossipLog();
    only.record('helped', 0);
    expect(only.pick(1, 0.5)).toBe('gossip-helped');
    expect(only.pick(1, 0.5)).toBe('gossip-helped');
  });
  it('caps the number of remembered deeds', () => {
    const g = new GossipLog();
    const types = Object.keys(DEED_CONTEXT) as DeedType[];
    types.forEach((t, i) => g.record(t, i));
    expect(g.size).toBeLessThanOrEqual(MAX_DEEDS);
  });
});

describe('DeedWatcher', () => {
  it('ignores the first reading and records rises', () => {
    const w = new DeedWatcher();
    const g = new GossipLog();
    w.observe({ missions: 5, fights: 2, raceMedals: 1 }, 0, g);
    expect(g.size).toBe(0);
    w.observe({ missions: 6, fights: 2, raceMedals: 1 }, 1, g);
    w.observe({ missions: 6, fights: 3, raceMedals: 2 }, 2, g);
    expect(
      g
        .recent(3)
        .map((d) => d.type)
        .sort(),
    ).toEqual(['fought', 'mission', 'race']);
  });
});

describe('gossip dialogue data', () => {
  const lines = loadDialogues();
  for (const [type, ctx] of Object.entries(DEED_CONTEXT)) {
    it(`${type}: ${ctx} has 3+ lines with Hindi and unreviewed status`, () => {
      const l = lines.filter((x) => x.context === ctx);
      expect(l.length).toBeGreaterThanOrEqual(3);
      for (const x of l) {
        expect(x.reviewed).toBe(false);
        expect(x.hindiScript).toBeTruthy();
        expect((hi as Record<string, unknown>)[x.id]).toBeDefined();
      }
    });
  }
  for (const ctx of ['errand-offer', 'errand-done', 'errand-reminder']) {
    it(`${ctx} has 3+ lines`, () => {
      expect(lines.filter((x) => x.context === ctx).length).toBeGreaterThanOrEqual(3);
    });
  }
});
