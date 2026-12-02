import { describe, expect, it } from 'vitest';
import { METRO_STATIONS } from '../metro/metroData';
import { ROUTE_DEFS } from '../npc/routes';
import { TAXI_STANDS } from '../vehicles/garage';
import { OPEN_ZONES } from './constants';
import { ICONIC_B_SITES } from './iconicSitesB';
import { ALL_SITES, EXISTING_SITES } from './landmarkSites';

const EXISTING = new Set(EXISTING_SITES.map((s) => s.id));

interface Rect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}
const rect = (s: { x: number; z: number; w: number; d: number }): Rect => ({
  minX: s.x - s.w / 2,
  maxX: s.x + s.w / 2,
  minZ: s.z - s.d / 2,
  maxZ: s.z + s.d / 2,
});
const gap = (a: Rect, b: Rect) =>
  Math.max(a.minX - b.maxX, b.minX - a.maxX, a.minZ - b.maxZ, b.minZ - a.maxZ);
const ptDist = (r: Rect, x: number, z: number) =>
  Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ));

describe('all landmark sites together', () => {
  it('has unique ids', () => {
    const ids = ALL_SITES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has no two zones overlapping', () => {
    const bad: string[] = [];
    for (let i = 0; i < ALL_SITES.length; i++) {
      for (let j = i + 1; j < ALL_SITES.length; j++) {
        const a = ALL_SITES[i]!;
        const b = ALL_SITES[j]!;
        // The six pre-existing landmarks overlap each other by design (Victoria sits on the Maidan).
        if (EXISTING.has(a.id) && EXISTING.has(b.id)) continue;
        if (gap(rect(a), rect(b)) <= 0) bad.push(`${a.id} / ${b.id}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('keeps every new (A and B) zone off the legacy open zones in constants.ts', () => {
    const bad: string[] = [];
    const own = new Set(ALL_SITES.map((s) => s.id));
    for (const z of OPEN_ZONES) {
      if (own.has(z.name)) continue;
      for (const s of ALL_SITES)
        if (!EXISTING.has(s.id) && gap(rect(s), z) <= 0) bad.push(`${s.id} / ${z.name}`);
    }
    expect(bad).toEqual([]);
  });

  it('keeps group-B zones >= 8 m from metro entrances and taxi stand slots', () => {
    const points: [string, number, number][] = METRO_STATIONS.map((m) => [m.id, m.x, m.z]);
    for (const t of TAXI_STANDS) {
      for (let i = 0; i < 8; i++) {
        points.push([`stand ${t.id}`, t.x + t.slotStep.dx * i, t.z + t.slotStep.dz * i]);
      }
    }
    const bad: string[] = [];
    for (const s of ICONIC_B_SITES) {
      for (const [name, x, z] of points) {
        if (ptDist(rect(s), x, z) < 8) bad.push(`${s.id} near ${name}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('keeps group-B zones >= 10 m from NPC route lines', () => {
    const bad: string[] = [];
    for (const s of ICONIC_B_SITES) {
      const r = rect(s);
      for (const route of ROUTE_DEFS) {
        const n = route.closed ? route.pts.length : route.pts.length - 1;
        for (let i = 0; i < n; i++) {
          const a = route.pts[i]!;
          const b = route.pts[(i + 1) % route.pts.length]!;
          for (let k = 0; k <= 200; k++) {
            const t = k / 200;
            if (ptDist(r, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) < 10) {
              bad.push(`${s.id} / ${route.id}`);
              break;
            }
          }
        }
      }
    }
    expect(bad).toEqual([]);
  });
});
