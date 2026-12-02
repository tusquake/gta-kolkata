import { describe, expect, it } from 'vitest';
import { GUIDE_STEPS, Guide, PandalTracker, bearingOnScreen, type GuideState } from './guide';
import { PANDAL_SITES } from '../world/pandalSites';

const blank: GuideState = {
  walked: 0,
  ranOnFoot: false,
  openedMap: false,
  enteredVehicle: false,
  drove: 0,
  talked: false,
  ate: false,
  pandalsVisited: 0,
  missionsStarted: 0,
};
const mem = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
};

describe('Guide', () => {
  it('starts at the first step and advances as the state is satisfied', () => {
    const g = new Guide();
    expect(g.update(blank)?.id).toBe('walk');
    expect(g.update({ ...blank, walked: 20 })?.id).toBe('run');
    expect(g.update({ ...blank, walked: 20, ranOnFoot: true, openedMap: true })?.id).toBe(
      'vehicle',
    );
  });
  it('pays each step once and finishes with null', () => {
    const g = new Guide();
    const paid: string[] = [];
    g.onComplete = (s) => paid.push(s.id);
    const all: GuideState = {
      walked: 99,
      ranOnFoot: true,
      openedMap: true,
      enteredVehicle: true,
      drove: 999,
      talked: true,
      ate: true,
      pandalsVisited: PANDAL_SITES.length,
      missionsStarted: 2,
    };
    expect(g.update(all)).toBeNull();
    g.update(all);
    expect(paid).toEqual(GUIDE_STEPS.map((s) => s.id));
  });
  it('remembers progress and the hidden flag', () => {
    const store = mem();
    const a = new Guide(store);
    a.update({ ...blank, walked: 50 });
    a.setHidden(true);
    const b = new Guide(store);
    expect(b.isDone('walk')).toBe(true);
    expect(b.hidden).toBe(true);
    expect(b.update(blank)?.id).toBe('run');
  });
  it('can skip a step without completing its condition', () => {
    const g = new Guide();
    const step = g.update(blank)!;
    g.skip(step);
    expect(g.update(blank)?.id).toBe('run');
  });
  it('survives corrupt storage', () => {
    const g = new Guide({ getItem: () => '{nope', setItem: () => void 0 });
    expect(g.update(blank)?.id).toBe('walk');
  });
});

describe('bearingOnScreen', () => {
  const o = { x: 0, z: 0 };
  it('is 0 straight ahead, positive to the right', () => {
    // yaw 0: the camera looks north (-z)
    expect(bearingOnScreen(o, { x: 0, z: -10 }, 0)).toBeCloseTo(0);
    expect(bearingOnScreen(o, { x: 10, z: 0 }, 0)).toBeCloseTo(Math.PI / 2);
    expect(bearingOnScreen(o, { x: -10, z: 0 }, 0)).toBeCloseTo(-Math.PI / 2);
    expect(Math.abs(bearingOnScreen(o, { x: 0, z: 10 }, 0))).toBeCloseTo(Math.PI);
  });
  it('follows the camera yaw', () => {
    // yaw pi: looks south (+z)
    expect(bearingOnScreen(o, { x: 0, z: 10 }, Math.PI)).toBeCloseTo(0);
  });
});

describe('PandalTracker', () => {
  it('marks a pandal only when inside, once, and persists', () => {
    const store = mem();
    const t = new PandalTracker(store);
    const p = PANDAL_SITES[0]!;
    expect(t.check(p.x + 30, p.z)).toBeNull();
    expect(t.check(p.x + 2, p.z)?.id).toBe(p.id);
    expect(t.check(p.x, p.z)).toBeNull();
    expect(new PandalTracker(store).count).toBe(1);
    expect(t.unvisited().length).toBe(PANDAL_SITES.length - 1);
  });
});
