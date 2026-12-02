import { describe, expect, it } from 'vitest';
import { Achievements } from './Achievements';
import { ACHIEVEMENTS } from './defs';
import type { KV } from '../storage';

const mem = (): KV => {
  const data: Record<string, string> = {};
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
};

describe('achievement data', () => {
  it('has 25+ unique bilingual entries including the required ids', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(25);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
    for (const a of ACHIEVEMENTS) {
      expect(a.bengali).toMatch(/[ঀ-৿]/);
      expect(a.description.bn).toMatch(/[ঀ-৿]/);
      expect(a.english.length).toBeGreaterThan(2);
      expect(a.description.en.length).toBeGreaterThan(5);
    }
    const ids = ACHIEVEMENTS.map((a) => a.id);
    for (const id of [
      'pandal-parikrama',
      'cha-premi',
      'boi-pagol',
      'howrah-bridge-bondhu',
      'explorer-10',
      'explorer-25',
      'explorer-45',
      'food-trail',
      'tram-rider',
      'metro-explorer',
      'ferry-captain',
      'photographer',
      'careful-driver',
      'thakuma-r-priyo',
      'festival-lover',
    ]) {
      expect(ids).toContain(id);
    }
  });
});

describe('Achievements', () => {
  it('unlocks manually, once, with events', () => {
    const got: string[] = [];
    const a = new Achievements({ storage: mem(), onUnlock: (d) => got.push(d.id) });
    expect(a.unlock('careful-driver')).toBe(true);
    expect(a.unlock('careful-driver')).toBe(false);
    expect(a.unlock('ghost')).toBe(false);
    expect(got).toEqual(['careful-driver']);
  });
  it('unlocks counter thresholds and reports progress', () => {
    const a = new Achievements({ storage: mem() });
    expect(a.increment('landmarks', 9)).toEqual([]);
    expect(a.progress('explorer-10')).toMatchObject({ current: 9, target: 10, unlocked: false });
    expect(a.increment('landmarks').map((d) => d.id)).toEqual(['explorer-10']);
    expect(a.isUnlocked('explorer-25')).toBe(false);
    a.setCounter('landmarks', 45);
    expect(a.isUnlocked('explorer-25') && a.isUnlocked('explorer-45')).toBe(true);
    expect(a.progress('explorer-45')?.fraction).toBe(1);
    a.setCounter('landmarks', 3); // never lowers
    expect(a.counter('landmarks')).toBe(45);
  });
  it('handles multiple achievements on one counter and bad input', () => {
    const a = new Achievements({ storage: mem() });
    expect(a.increment('missions').map((d) => d.id)).toEqual(['first-mission']);
    a.increment('missions', 4);
    expect(a.isUnlocked('mission-veteran')).toBe(true);
    expect(a.increment('missions', -3)).toEqual([]);
    expect(a.increment('missions', NaN)).toEqual([]);
    expect(a.progress('nope')).toBeUndefined();
  });
  it('supports unsubscribe', () => {
    const a = new Achievements({ storage: mem() });
    let n = 0;
    const off = a.subscribe(() => n++);
    a.unlock('thakuma-r-priyo');
    off();
    a.unlock('careful-driver');
    expect(n).toBe(1);
  });
  it('persists and validates', () => {
    const st = mem();
    const a = new Achievements({ storage: st });
    a.increment('photos', 4);
    a.unlock('careful-driver', 123);
    const b = new Achievements({ storage: st });
    expect(b.isUnlocked('careful-driver')).toBe(true);
    expect(b.counter('photos')).toBe(4);
    st.setItem(
      'gta-kolkata:culture:achievements',
      JSON.stringify({
        version: 1,
        unlocked: { ghost: 1, 'cha-premi': 'x', 'boi-pagol': 5 },
        counters: { photos: -4, chai: 3.7, evil: 9 },
      }),
    );
    const c = new Achievements({ storage: st });
    expect(c.unlocked().map((d) => d.id)).toEqual(['boi-pagol']);
    expect(c.counter('photos')).toBe(0);
    expect(c.counter('chai')).toBe(3);
    st.setItem('gta-kolkata:culture:achievements', '[]');
    expect(new Achievements({ storage: st }).unlocked()).toEqual([]);
  });
});
