import { describe, expect, it } from 'vitest';
import type { LandmarkSite } from '../world/landmarkTypes';
import { Discovery } from './discovery';

const sites: LandmarkSite[] = [
  { id: 'a', x: 0, z: 0, w: 10, d: 10 },
  { id: 'temple', x: 100, z: 0, w: 20, d: 20, sacred: true, discoverRadius: 30 },
];

const memory = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
};

describe('Discovery', () => {
  it('finds a landmark once when the player gets close', () => {
    const d = new Discovery(sites, memory());
    expect(d.update(200, 200)).toHaveLength(0);
    expect(d.update(5, 5).map((s) => s.id)).toEqual(['a']);
    expect(d.update(5, 5)).toHaveLength(0);
    expect(d.count).toBe(1);
    expect(d.has('a')).toBe(true);
  });

  it('persists progress and ignores corrupt or unknown stored data', () => {
    const store = memory();
    new Discovery(sites, store).update(0, 0);
    expect(new Discovery(sites, store).has('a')).toBe(true);
    store.setItem('gta-kolkata:discovered', '{not json');
    expect(new Discovery(sites, store).count).toBe(0);
    store.setItem('gta-kolkata:discovered', JSON.stringify(['ghost', 'a']));
    expect(new Discovery(sites, store).ids()).toEqual(['a']);
  });

  it('knows when the player is at a sacred place', () => {
    const d = new Discovery(sites, memory());
    expect(d.sacredAt(100, 0)?.id).toBe('temple');
    expect(d.sacredAt(100 + 10 + 17, 0)?.id).toBe('temple'); // still inside the 18 m calm ring
    expect(d.sacredAt(100 + 10 + 25, 0)).toBeNull();
    expect(d.sacredAt(0, 0)).toBeNull();
  });

  it('restores from a save', () => {
    const d = new Discovery(sites, memory());
    d.restore(['temple', 'nope']);
    expect(d.ids()).toEqual(['temple']);
  });
});
