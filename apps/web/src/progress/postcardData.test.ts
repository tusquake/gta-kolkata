import { describe, expect, it } from 'vitest';
import { METRO_STATIONS } from '../metro/metroData';
import { TAXI_STANDS } from '../vehicles/garage';
import { OPEN_ZONES } from '../world/constants';
import { ALL_SITES } from '../world/landmarkSites';
import { PANDAL_CLEAR, PANDAL_SITES } from '../world/pandalSites';
import { ROADS } from '../world/roadData';
import { POSTCARD_POSITIONS } from './postcardData';

function segDist(px: number, pz: number, a: number[], b: number[]): number {
  const dx = b[0]! - a[0]!;
  const dz = b[2]! - a[2]!;
  const l2 = dx * dx + dz * dz;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - a[0]!) * dx + (pz - a[2]!) * dz) / l2));
  return Math.hypot(px - (a[0]! + dx * t), pz - (a[2]! + dz * t));
}

/** Smallest gap between the point and any road's edge (negative = on a road). */
function roadEdgeGap(x: number, z: number): number {
  let best = Infinity;
  for (const r of ROADS)
    for (let i = 0; i + 1 < r.points.length; i++)
      best = Math.min(best, segDist(x, z, r.points[i]!, r.points[i + 1]!) - r.width / 2);
  return best;
}

const inRect = (
  x: number,
  z: number,
  r: { x: number; z: number; w: number; d: number },
  m: number,
) => Math.abs(x - r.x) < r.w / 2 + m && Math.abs(z - r.z) < r.d / 2 + m;

describe('postcard layout', () => {
  const pts = POSTCARD_POSITIONS.map(([x, z], i) => ({ x, z, i }));

  it('keeps every card off the roads (at least 1.5 m from the edge, near the verge)', () => {
    for (const p of pts) {
      const gap = roadEdgeGap(p.x, p.z);
      expect(gap, `card ${p.i}`).toBeGreaterThanOrEqual(1.5);
      // Close enough to a road that generic buildings (3 m setback) cannot stand here.
      expect(gap, `card ${p.i}`).toBeLessThan(3);
    }
  });

  it('keeps cards out of landmark footprints, sacred places and open zones', () => {
    for (const p of pts) {
      for (const s of ALL_SITES)
        expect(inRect(p.x, p.z, s, 2), `card ${p.i} in ${s.id}`).toBe(false);
      for (const z of OPEN_ZONES)
        expect(
          p.x > z.minX && p.x < z.maxX && p.z > z.minZ && p.z < z.maxZ,
          `card ${p.i} in zone ${z.name}`,
        ).toBe(false);
    }
    for (const s of ALL_SITES.filter((x) => x.sacred))
      for (const p of pts) expect(inRect(p.x, p.z, s, 5), `card ${p.i} near ${s.id}`).toBe(false);
  });

  it('keeps cards out of pandals, metro entrances, taxi stands and the river', () => {
    for (const p of pts) {
      for (const d of PANDAL_SITES)
        expect(Math.abs(p.x - d.x) < PANDAL_CLEAR && Math.abs(p.z - d.z) < PANDAL_CLEAR).toBe(
          false,
        );
      for (const m of METRO_STATIONS) expect(Math.hypot(p.x - m.x, p.z - m.z)).toBeGreaterThan(8);
      for (const t of TAXI_STANDS)
        for (let k = 0; k < 8; k++)
          expect(
            Math.hypot(p.x - (t.x + t.slotStep.dx * k), p.z - (t.z + t.slotStep.dz * k)),
          ).toBeGreaterThan(4);
      expect(Math.abs(p.x), `card ${p.i} river`).toBeGreaterThan(50);
      expect(Math.abs(p.x)).toBeLessThan(430);
      expect(Math.abs(p.z)).toBeLessThan(430);
    }
  });

  it('spreads the cards out (no two within 20 m) and puts some beside landmarks', () => {
    for (const a of pts)
      for (const b of pts)
        if (a.i < b.i) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(20);
    const near = pts.filter((p) => ALL_SITES.some((s) => inRect(p.x, p.z, s, 12)));
    expect(near.length).toBeGreaterThanOrEqual(15);
  });
});
