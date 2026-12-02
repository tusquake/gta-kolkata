import { describe, expect, it } from 'vitest';
import { OPEN_ZONES, inZone } from './constants';
import { PANDAL_CLEAR, PANDAL_SITES } from './pandalSites';
import { ROADS } from './roadData';

const dist = (px: number, pz: number, a: number[], b: number[]): number => {
  const dx = b[0]! - a[0]!;
  const dz = b[2]! - a[2]!;
  const l = dx * dx + dz * dz;
  const t = l ? Math.max(0, Math.min(1, ((px - a[0]!) * dx + (pz - a[2]!) * dz) / l)) : 0;
  return Math.hypot(px - (a[0]! + dx * t), pz - (a[2]! + dz * t));
};

describe('street pandal sites', () => {
  it('have unique ids, real roads and unit normals', () => {
    expect(new Set(PANDAL_SITES.map((p) => p.id)).size).toBe(PANDAL_SITES.length);
    for (const p of PANDAL_SITES) {
      expect(ROADS.some((r) => r.id === p.road)).toBe(true);
      expect(Math.hypot(p.nx, p.nz)).toBeCloseTo(1, 1);
    }
  });
  it('never sit on a road (pandal body is about 7 m from its centre)', () => {
    for (const p of PANDAL_SITES)
      for (const r of ROADS)
        for (let i = 0; i < r.points.length - 1; i++)
          expect(dist(p.x, p.z, r.points[i]!, r.points[i + 1]!)).toBeGreaterThan(r.width / 2 + 7);
  });
  it('reserve their land from ordinary buildings', () => {
    for (const p of PANDAL_SITES)
      expect(OPEN_ZONES.some((z) => inZone(z, p.x, p.z) && z.maxX - z.minX >= PANDAL_CLEAR)).toBe(
        true,
      );
  });
});
