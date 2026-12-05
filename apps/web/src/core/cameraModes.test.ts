import { describe, expect, it } from 'vitest';
import {
  cinematicFov,
  cinematicPose,
  cockpitPose,
  loadCameraMode,
  nextCameraMode,
  parseCameraMode,
  saveCameraMode,
} from './cameraModes';

const mem = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
};

describe('camera mode cycling and persistence', () => {
  it('cycles chase -> cockpit -> cinematic -> chase', () => {
    expect(nextCameraMode('chase')).toBe('cockpit');
    expect(nextCameraMode('cockpit')).toBe('cinematic');
    expect(nextCameraMode('cinematic')).toBe('chase');
  });
  it('parses junk as chase', () => {
    expect(parseCameraMode('cockpit')).toBe('cockpit');
    expect(parseCameraMode('nope')).toBe('chase');
    expect(parseCameraMode(null)).toBe('chase');
  });
  it('round-trips through storage and survives a broken store', () => {
    const s = mem();
    expect(loadCameraMode(s)).toBe('chase');
    saveCameraMode('cinematic', s);
    expect(loadCameraMode(s)).toBe('cinematic');
    const broken = {
      getItem: () => {
        throw new Error('x');
      },
      setItem: () => {
        throw new Error('x');
      },
    };
    expect(loadCameraMode(broken)).toBe('chase');
    expect(() => saveCameraMode('cockpit', broken)).not.toThrow();
  });
});

describe('cockpitPose', () => {
  it('sits ahead of and above the body, looking along the heading', () => {
    const p = cockpitPose({ x: 10, y: 1, z: 20 }, 0, { fwd: 0.3, up: 1 }, 0);
    expect(p.px).toBeCloseTo(10);
    expect(p.pz).toBeCloseTo(20.3);
    expect(p.py).toBeCloseTo(2);
    expect(p.lz).toBeGreaterThan(p.pz);
  });
  it('follows the heading', () => {
    const p = cockpitPose({ x: 0, y: 0, z: 0 }, Math.PI / 2, { fwd: 1, up: 1 }, 0);
    expect(p.px).toBeCloseTo(1);
    expect(p.lx).toBeGreaterThan(20);
    expect(Math.abs(p.lz)).toBeLessThan(1e-6);
  });
  it('widens the field of view with speed within limits', () => {
    const slow = cockpitPose({ x: 0, y: 0, z: 0 }, 0, { fwd: 0, up: 1 }, 0).fov;
    const fast = cockpitPose({ x: 0, y: 0, z: 0 }, 0, { fwd: 0, up: 1 }, 100).fov;
    expect(fast).toBeGreaterThan(slow);
    expect(fast).toBeLessThanOrEqual(82);
  });
});

describe('cinematicPose', () => {
  const body = { x: 0, y: 0, z: 0 };
  it('starts behind the vehicle, low, looking at it', () => {
    const p = cinematicPose(body, 0, 0, 0);
    expect(p.pz).toBeLessThan(0); // heading 0 -> behind is -z
    expect(p.py).toBeGreaterThan(0.9);
    expect(p.py).toBeLessThan(2);
    expect(p.lx).toBe(0);
  });
  it('orbits over time at a bounded distance', () => {
    const a = cinematicPose(body, 0, 10, 0);
    const b = cinematicPose(body, 0, 10, 20);
    expect(Math.hypot(a.px - b.px, a.pz - b.pz)).toBeGreaterThan(1);
    for (const t of [0, 5, 30, 90]) {
      const p = cinematicPose(body, 0, 40, t);
      const r = Math.hypot(p.px, p.pz);
      expect(r).toBeGreaterThanOrEqual(6.4);
      expect(r).toBeLessThanOrEqual(12.1);
    }
  });
  it('fov grows with speed and is clamped', () => {
    expect(cinematicFov(0)).toBe(48);
    expect(cinematicFov(20)).toBeGreaterThan(cinematicFov(5));
    expect(cinematicFov(500)).toBe(84);
  });
});
