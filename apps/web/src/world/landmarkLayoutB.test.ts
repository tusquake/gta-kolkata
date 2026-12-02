import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ROUTE_DEFS } from '../npc/routes';
import { ICONIC_B_SITES } from './iconicSitesB';
import { LANDMARKS } from './landmarkIds';
import { GlowSet } from './landmarks/glow';
import { buildIconicB } from './landmarks/iconicB';

const IDS = LANDMARKS.filter((l) => l.group === 'B').map((l) => l.id);
const MIN_GAP = 6;
const ROUTE_CLEARANCE = 10;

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
const inside = (r: Rect, o: Rect) =>
  r.minX >= o.minX && r.maxX <= o.maxX && r.minZ >= o.minZ && r.maxZ <= o.maxZ;
const R = (minX: number, maxX: number, minZ: number, maxZ: number): Rect => ({
  minX,
  maxX,
  minZ,
  maxZ,
});

/** Regions the brief allows (east bank pockets, parking lot, west bank). */
const REGIONS: Rect[] = [
  R(72, 410, -84, -30),
  R(72, 410, 30, 84),
  R(336, 430, 98, 250),
  R(72, 322, 210, 372),
  R(40, 70, 25, 85),
  R(-430, -250, -430, 430),
  R(-235, -70, -125, 50),
  R(-235, -70, 240, 420),
];
const FORBIDDEN: { name: string; r: Rect }[] = [
  { name: 'Maidan', r: R(150, 270, 40, 160) },
  { name: 'PujaDistrict', r: R(70, 160, 100, 180) },
  { name: 'ScienceCity', r: R(335, 432, 252, 348) },
  { name: 'PrincepGhat', r: R(40, 80, -100, -40) },
  { name: 'Stadium', r: R(105, 205, -340, -262) },
  { name: 'tram corridor', r: R(72, 425, 178, 208) },
];
const RIVER_ONLY = 'vidyasagar-setu';
const RIVER_REGION = R(-40, 40, -345, -315);

/** Distance between a rectangle and an (axis-aligned or not) segment. */
function rectSegDistance(r: Rect, a: [number, number], b: [number, number]): number {
  const ptRect = (x: number, z: number) =>
    Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ));
  const ptSeg = (px: number, pz: number) => {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(px - (a[0] + dx * t), pz - (a[1] + dz * t));
  };
  // Segment crossing the rectangle (sampled finely: routes are long straight lines).
  const n = 400;
  let min = Infinity;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    min = Math.min(min, ptRect(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t));
  }
  for (const [cx, cz] of [
    [r.minX, r.minZ],
    [r.minX, r.maxZ],
    [r.maxX, r.minZ],
    [r.maxX, r.maxZ],
  ] as const) {
    min = Math.min(min, ptSeg(cx, cz));
  }
  return min;
}

describe('landmark layout B (pure data)', () => {
  it('has all 25 group-B ids, unique, each in the registry', () => {
    expect(IDS).toHaveLength(25);
    const ids = ICONIC_B_SITES.map((s) => s.id);
    expect(ids).toHaveLength(25);
    expect(new Set(ids).size).toBe(25);
    expect([...ids].sort()).toEqual([...IDS].sort());
  });

  it('keeps footprints on the map, in allowed regions and out of forbidden zones', () => {
    for (const s of ICONIC_B_SITES) {
      const r = rect(s);
      expect(r.minX, s.id).toBeGreaterThanOrEqual(-440);
      expect(r.maxX, s.id).toBeLessThanOrEqual(440);
      expect(r.minZ, s.id).toBeGreaterThanOrEqual(-440);
      expect(r.maxZ, s.id).toBeLessThanOrEqual(440);
      if (s.id === RIVER_ONLY) {
        expect(inside(r, RIVER_REGION), s.id).toBe(true);
      } else {
        // Nothing but the bridge may stand in the river column.
        expect(r.maxX < -40 || r.minX > 40, `${s.id} river`).toBe(true);
        expect(
          REGIONS.some((reg) => inside(r, reg)),
          `${s.id} in an allowed region`,
        ).toBe(true);
      }
      for (const f of FORBIDDEN) expect(gap(r, f.r), `${s.id} vs ${f.name}`).toBeGreaterThan(0);
      const big = ['eco-park', 'rabindra-sarobar', 'millennium-park', 'great-banyan'].includes(
        s.id,
      );
      // Footprints are at most 70x70, parks and lakes up to 100x80.
      // The bridge spans the whole 80 m river column.
      expect(s.w, s.id).toBeLessThanOrEqual(big ? 100 : s.id === RIVER_ONLY ? 80 : 70);
      expect(s.d, s.id).toBeLessThanOrEqual(big ? 80 : 70);
    }
  });

  it('keeps footprints >= 6 m apart', () => {
    for (let i = 0; i < ICONIC_B_SITES.length; i++) {
      for (let j = i + 1; j < ICONIC_B_SITES.length; j++) {
        const a = ICONIC_B_SITES[i]!;
        const b = ICONIC_B_SITES[j]!;
        expect(gap(rect(a), rect(b)), `${a.id} vs ${b.id}`).toBeGreaterThanOrEqual(MIN_GAP);
      }
    }
  });

  it('stays >= 10 m from every NPC route line', () => {
    for (const s of ICONIC_B_SITES) {
      const r = rect(s);
      for (const route of ROUTE_DEFS) {
        const pts = route.pts;
        const n = route.closed ? pts.length : pts.length - 1;
        for (let i = 0; i < n; i++) {
          const d = rectSegDistance(r, pts[i]!, pts[(i + 1) % pts.length]!);
          expect(d, `${s.id} vs route ${route.id} edge ${i}`).toBeGreaterThanOrEqual(
            ROUTE_CLEARANCE,
          );
        }
      }
    }
  });

  it('gives every site a collectible and a photo spot within reach of the footprint', () => {
    for (const s of ICONIC_B_SITES) {
      const near = rect({ x: s.x, z: s.z, w: s.w + 30, d: s.d + 30 });
      expect(s.collectible, s.id).toBeDefined();
      expect(s.photoSpot, s.id).toBeDefined();
      const c = s.collectible!;
      const p = s.photoSpot!;
      for (const pt of [c, p]) {
        expect(pt.x, s.id).toBeGreaterThanOrEqual(near.minX);
        expect(pt.x, s.id).toBeLessThanOrEqual(near.maxX);
        expect(pt.z, s.id).toBeGreaterThanOrEqual(near.minZ);
        expect(pt.z, s.id).toBeLessThanOrEqual(near.maxZ);
      }
      expect(Number.isFinite(p.yaw), s.id).toBe(true);
      expect(s.discoverRadius ?? 1, s.id).toBeGreaterThan(0);
      if (s.id !== RIVER_ONLY) {
        // Ordinary sites: both points are inside the footprint, in the south plaza.
        const r = rect(s);
        for (const pt of [c, p]) {
          expect(pt.x, s.id).toBeGreaterThan(r.minX);
          expect(pt.x, s.id).toBeLessThan(r.maxX);
          expect(pt.z, s.id).toBeGreaterThan(r.minZ);
          expect(pt.z, s.id).toBeLessThan(r.maxZ);
        }
      }
    }
  });
});

describe('buildIconicB', () => {
  const g = globalThis as unknown as { document?: unknown };
  const original = g.document;

  beforeAll(() => {
    // makeBoard draws on a canvas: a minimal shim is enough for building meshes in Node.
    const ctx = new Proxy(
      {},
      {
        get: (_t, prop) => (prop === 'measureText' ? () => ({ width: 10 }) : () => undefined),
        set: () => true,
      },
    );
    g.document = {
      createElement: () => ({ width: 0, height: 0, getContext: () => ctx }),
    };
  });
  afterAll(() => {
    g.document = original;
  });

  it('returns 25 non-empty builders with colliders and geometry inside their footprint', () => {
    const builders = buildIconicB(new GlowSet());
    expect(builders).toHaveLength(25);
    const problems: string[] = [];
    builders.forEach((b, i) => {
      const s = ICONIC_B_SITES[i]!;
      expect(b.group.children.length, s.id).toBeGreaterThan(0);
      expect(b.group.position.x, s.id).toBe(s.x);
      expect(b.group.position.z, s.id).toBe(s.z);
      // Solid parts exist for every landmark (the buildings, trees, kerbs...).
      expect(b.boxes.length, `${s.id} has colliders`).toBeGreaterThan(0);
      const r = rect(s);
      const tol = 1.5;
      for (const box of b.boxes) {
        if (
          box.x - box.hx < r.minX - tol ||
          box.x + box.hx > r.maxX + tol ||
          box.z - box.hz < r.minZ - tol ||
          box.z + box.hz > r.maxZ + tol
        ) {
          problems.push(`${s.id} collider at ${box.x.toFixed(1)},${box.z.toFixed(1)}`);
        }
      }
      // Geometry roughly stays within the footprint (the bridge reaches across the river).
      b.group.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(b.group);
      const slack = s.id === RIVER_ONLY ? 8 : 4;
      if (
        bb.min.x < r.minX - slack ||
        bb.max.x > r.maxX + slack ||
        bb.min.z < r.minZ - slack ||
        bb.max.z > r.maxZ + slack
      ) {
        problems.push(
          `${s.id} bbox x ${bb.min.x.toFixed(1)}..${bb.max.x.toFixed(1)} z ${bb.min.z.toFixed(1)}..${bb.max.z.toFixed(1)} vs ${r.minX}..${r.maxX} ${r.minZ}..${r.maxZ}`,
        );
      }
    });
    expect(problems).toEqual([]);
  });
});
