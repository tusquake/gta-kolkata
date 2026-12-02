import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { OPEN_ZONES } from './constants';
import { ICONIC_A_SITES } from './iconicSitesA';
import { LANDMARKS } from './landmarkIds';
import { GlowSet } from './landmarks/glow';
import { buildIconicA } from './landmarks/iconicA';
import { ROUTE_DEFS } from '../npc/routes';

const IDS = LANDMARKS.filter((l) => l.group === 'A').map((l) => l.id);
const MIN_GAP = 6;
const RIVER = 40;
const REGION = { minX: 72, maxX: 410, minZ: -350, maxZ: -100 };

const rect = (s: { x: number; z: number; w: number; d: number }) => ({
  minX: s.x - s.w / 2,
  maxX: s.x + s.w / 2,
  minZ: s.z - s.d / 2,
  maxZ: s.z + s.d / 2,
});
/** Gap between two axis-aligned rectangles (negative when they overlap). */
const gap = (a: ReturnType<typeof rect>, b: ReturnType<typeof rect>) =>
  Math.max(a.minX - b.maxX, b.minX - a.maxX, a.minZ - b.maxZ, b.minZ - a.maxZ);

describe('landmark layout A (pure data)', () => {
  it('has all 14 group-A ids, unique, and each is in the registry', () => {
    expect(IDS).toHaveLength(14);
    const sites = ICONIC_A_SITES.map((s) => s.id);
    expect(new Set(sites).size).toBe(sites.length);
    expect([...sites].sort()).toEqual([...IDS].sort());
  });

  it('keeps every footprint inside the allowed north-east region and out of the river', () => {
    for (const s of ICONIC_A_SITES) {
      const r = rect(s);
      expect(r.minX, s.id).toBeGreaterThanOrEqual(REGION.minX);
      expect(r.maxX, s.id).toBeLessThanOrEqual(REGION.maxX);
      expect(r.minZ, s.id).toBeGreaterThanOrEqual(REGION.minZ);
      expect(r.maxZ, s.id).toBeLessThanOrEqual(REGION.maxZ);
      expect(r.minX, s.id).toBeGreaterThan(RIVER);
      const max = s.id === 'fort-william' ? [90, 80] : [70, 70];
      expect(s.w, s.id).toBeLessThanOrEqual(max[0]!);
      expect(s.d, s.id).toBeLessThanOrEqual(max[1]!);
    }
  });

  it('keeps footprints >= 6 m apart and clear of the Stadium zone', () => {
    const stadium = OPEN_ZONES.find((z) => z.name === 'Stadium')!;
    for (let i = 0; i < ICONIC_A_SITES.length; i++) {
      const a = rect(ICONIC_A_SITES[i]!);
      expect(gap(a, stadium), `${ICONIC_A_SITES[i]!.id} vs stadium`).toBeGreaterThanOrEqual(
        MIN_GAP,
      );
      for (let j = i + 1; j < ICONIC_A_SITES.length; j++) {
        const b = rect(ICONIC_A_SITES[j]!);
        expect(
          gap(a, b),
          `${ICONIC_A_SITES[i]!.id} vs ${ICONIC_A_SITES[j]!.id}`,
        ).toBeGreaterThanOrEqual(MIN_GAP);
      }
    }
  });

  it('stays >= 10 m from the east-north NPC route lines', () => {
    const route = ROUTE_DEFS.find((r) => r.id === 'east-north')!;
    const xs = new Set(route.pts.map((p) => p[0]));
    const zs = new Set(route.pts.map((p) => p[1]));
    for (const s of ICONIC_A_SITES) {
      const r = rect(s);
      for (const x of xs)
        if (r.maxX > x - 10 && r.minX < x + 10) expect.fail(`${s.id} near x=${x}`);
      for (const z of zs)
        if (r.maxZ > z - 10 && r.minZ < z + 10) expect.fail(`${s.id} near z=${z}`);
    }
  });

  it('flags worship places as sacred', () => {
    const sacred = [
      'dakshineswar-kali-temple',
      'belur-math',
      'kalighat-temple',
      'nakhoda-mosque',
      'pareshnath-jain-temple',
      'armenian-church',
      'st-pauls-cathedral',
      'mother-house',
    ];
    for (const id of sacred) expect(ICONIC_A_SITES.find((s) => s.id === id)?.sacred, id).toBe(true);
    for (const s of ICONIC_A_SITES) if (!sacred.includes(s.id)) expect(s.sacred, s.id).toBeFalsy();
  });

  it('gives every site a collectible and a photo spot inside its footprint', () => {
    for (const s of ICONIC_A_SITES) {
      const r = rect(s);
      expect(s.collectible, s.id).toBeDefined();
      expect(s.photoSpot, s.id).toBeDefined();
      for (const p of [s.collectible!, s.photoSpot!]) {
        expect(p.x, s.id).toBeGreaterThanOrEqual(r.minX);
        expect(p.x, s.id).toBeLessThanOrEqual(r.maxX);
        expect(p.z, s.id).toBeGreaterThanOrEqual(r.minZ);
        expect(p.z, s.id).toBeLessThanOrEqual(r.maxZ);
      }
      expect(Number.isFinite(s.photoSpot!.yaw)).toBe(true);
      expect(s.clearRoads).toBe(true);
    }
  });
});

describe('buildIconicA', () => {
  const g = globalThis as unknown as { document?: unknown };
  const had = 'document' in g;
  const saved = g.document;

  beforeAll(() => {
    // Minimal canvas shim: boards only need a 2d context that accepts drawing calls.
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (t, k) => (k in t ? t[k as string] : vi.fn()),
      set: (t, k, v) => ((t[k as string] = v), true),
    });
    g.document = {
      createElement: () => ({ width: 0, height: 0, getContext: () => ctx }),
    };
  });
  afterAll(() => {
    if (had) g.document = saved;
    else delete g.document;
  });

  it('returns one non-empty builder per landmark with solid parts inside the 3 m ring', () => {
    const builders = buildIconicA(new GlowSet());
    expect(builders).toHaveLength(14);
    builders.forEach((b, i) => {
      const s = ICONIC_A_SITES[i]!;
      expect(b.group.name).toBe(s.id);
      expect(b.group.children.length, s.id).toBeGreaterThan(10);
      expect(
        b.group.children.some((c) => c.name.startsWith('board:')),
        `${s.id} board`,
      ).toBe(true);
      const r = rect(s);
      for (const c of b.boxes) {
        expect(c.x - c.hx, s.id).toBeGreaterThanOrEqual(r.minX + 3 - 0.01);
        expect(c.x + c.hx, s.id).toBeLessThanOrEqual(r.maxX - 3 + 0.01);
        expect(c.z - c.hz, s.id).toBeGreaterThanOrEqual(r.minZ + 3 - 0.01);
        expect(c.z + c.hz, s.id).toBeLessThanOrEqual(r.maxZ - 3 + 0.01);
      }
      expect(b.boxes.length, s.id).toBeGreaterThan(0);
    });
  });
});
