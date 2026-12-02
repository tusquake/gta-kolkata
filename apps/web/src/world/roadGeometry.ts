import { chunkCoord, chunkKey, inZone, type Zone } from './constants';
import type { RoadDef, Vec3 } from './roadData';

/** Raw vertex arrays (kept three-free so this module is trivially unit-testable). */
export interface MeshBuf {
  pos: number[];
  uv: number[];
  idx: number[];
}
/** Roads with lane markings (avenue/street/bridge) vs bare lanes. */
export interface ChunkRoads {
  marked: MeshBuf;
  plain: MeshBuf;
  /** Raised footpaths beside avenues and streets. */
  pave: MeshBuf;
  /** Decorative cobblestone (setts) road surface (BBD Bagh-like area). */
  cobble: MeshBuf;
  /** Tram track strip inlaid flush in the road along Park Street. */
  tram: MeshBuf;
}
/** Flattened road piece used to keep buildings off the carriageway. */
export interface RoadSegment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  half: number;
  /** Index of the road this piece belongs to. */
  road: number;
}
export interface RoadGeometry {
  chunks: Map<string, ChunkRoads>;
  segments: Map<string, RoadSegment[]>;
}

/** Texture tile length along the road, in world units (matches the road texture). */
export const ROAD_TILE = 10;
/** Roads sit slightly above the ground; polygonOffset in the material handles the rest. */
const ROAD_LIFT = 0.06;
const PAVE_W = 2.6;
const PAVE_H = 0.1;

const emptyBuf = (): MeshBuf => ({ pos: [], uv: [], idx: [] });
const emptyRoads = (): ChunkRoads => ({
  marked: emptyBuf(),
  plain: emptyBuf(),
  pave: emptyBuf(),
  cobble: emptyBuf(),
  tram: emptyBuf(),
});

/** Cobbled (setts) district, decorative only: road pieces whose midpoint lies inside use the cobble surface. */
export const COBBLE_ZONE = { minX: 170, maxX: 300, minZ: -250, maxZ: -100 };
export const isCobble = (x: number, z: number): boolean =>
  x >= COBBLE_ZONE.minX && x <= COBBLE_ZONE.maxX && z >= COBBLE_ZONE.minZ && z <= COBBLE_ZONE.maxZ;

/** Tram line along Park Street (matches npc/tram.ts): the rails are inlaid in a narrow strip. */
export const TRAM_LINE = { z: 190, x0: 80, x1: 420, half: 1.8, roadId: 'park-street' };
/** Texture lengths (world units per texture tile) of the cobble and tram surfaces. */
export const COBBLE_TILE = 2.5;
export const TRAM_TILE = 4;

/** Splits a polyline so no piece is longer than maxLen (xz distance), interpolating y. */
export function densify(points: Vec3[], maxLen: number): Vec3[] {
  const out: Vec3[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / maxLen));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
    }
  }
  const last = points[points.length - 1];
  if (last) out.push(last);
  return out;
}

/**
 * Turns road polylines into per-chunk ribbon geometry. Each ribbon quad is assigned to the
 * chunk containing its midpoint, so chunks can stream in and out independently.
 */
export function buildRoadGeometry(
  roads: RoadDef[],
  maxPiece = 12,
  clearZones: Zone[] = [],
): RoadGeometry {
  const chunks = new Map<string, ChunkRoads>();
  const segments = new Map<string, RoadSegment[]>();

  const edgeData: {
    road: RoadDef;
    order: number;
    d: Vec3[];
    left: Vec3[];
    right: Vec3[];
    nrm: [number, number][];
    dist: number[];
  }[] = [];
  roads.forEach((road, order) => {
    const d = densify(road.points, maxPiece);
    const n = d.length;
    if (n < 2) return;
    const half = road.width / 2;

    // Left/right edge points with a direction averaged over neighbours (smooth corners).
    const left: Vec3[] = [];
    const right: Vec3[] = [];
    const nrm: [number, number][] = [];
    const dist: number[] = [0];
    for (let i = 0; i < n; i++) {
      const prev = d[Math.max(i - 1, 0)]!;
      const next = d[Math.min(i + 1, n - 1)]!;
      const tx = next[0] - prev[0];
      const tz = next[2] - prev[2];
      const len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len;
      const nz = tx / len;
      const c = d[i]!;
      const y = c[1] + ROAD_LIFT + order * 0.002;
      nrm.push([nx, nz]);
      left.push([c[0] + nx * half, y, c[2] + nz * half]);
      right.push([c[0] - nx * half, y, c[2] - nz * half]);
      if (i > 0) {
        const q = d[i - 1]!;
        dist.push(dist[i - 1]! + Math.hypot(c[0] - q[0], c[2] - q[2]));
      }
    }

    edgeData.push({ road, order, d, left, right, nrm, dist });
    for (let i = 0; i < n - 1; i++) {
      const a = d[i]!;
      const b = d[i + 1]!;
      const mx = (a[0] + b[0]) / 2;
      const mz = (a[2] + b[2]) / 2;
      if (clearZones.some((z) => inZone(z, mx, mz))) continue; // landmark footprint
      const key = chunkKey(chunkCoord(mx), chunkCoord(mz));

      let entry = chunks.get(key);
      if (!entry) chunks.set(key, (entry = emptyRoads()));
      const cobbled = road.kind !== 'bridge' && a[1] < 0.3 && isCobble(mx, mz);
      const buf = cobbled ? entry.cobble : road.kind === 'lane' ? entry.plain : entry.marked;

      const base = buf.pos.length / 3;
      buf.pos.push(...left[i]!, ...right[i]!, ...left[i + 1]!, ...right[i + 1]!);
      const tile = cobbled ? COBBLE_TILE : ROAD_TILE;
      const va = dist[i]! / tile;
      const vb = dist[i + 1]! / tile;
      const ur = cobbled ? road.width / COBBLE_TILE : 1;
      buf.uv.push(0, va, ur, va, 0, vb, ur, vb);
      // Wound counter-clockwise seen from above so normals point up.
      buf.idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);

      // Tram track strip, slightly above the carriageway, only where the tram runs.
      if (road.id === TRAM_LINE.roadId && mx >= TRAM_LINE.x0 && mx <= TRAM_LINE.x1) {
        const tb = entry.tram;
        const tbase = tb.pos.length / 3;
        const ty = (k: number) => d[k]![1] + ROAD_LIFT + order * 0.002 + 0.025;
        const pt = (k: number, side: number): Vec3 => [
          d[k]![0] + nrm[k]![0] * TRAM_LINE.half * side,
          ty(k),
          d[k]![2] + nrm[k]![1] * TRAM_LINE.half * side,
        ];
        tb.pos.push(...pt(i, 1), ...pt(i, -1), ...pt(i + 1, 1), ...pt(i + 1, -1));
        tb.uv.push(
          0,
          dist[i]! / TRAM_TILE,
          1,
          dist[i]! / TRAM_TILE,
          0,
          dist[i + 1]! / TRAM_TILE,
          1,
          dist[i + 1]! / TRAM_TILE,
        );
        tb.idx.push(tbase, tbase + 2, tbase + 1, tbase + 1, tbase + 2, tbase + 3);
      }

      let segs = segments.get(key);
      if (!segs) segments.set(key, (segs = []));
      segs.push({ ax: a[0], az: a[2], bx: b[0], bz: b[2], half, road: order });
    }
  });

  // Footpaths: raised strips beside avenues and streets, left out where another road crosses.
  const nearby = (x: number, z: number): RoadSegment[] => {
    const out: RoadSegment[] = [];
    const cx = chunkCoord(x);
    const cz = chunkCoord(z);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++)
        out.push(...(segments.get(chunkKey(cx + dx, cz + dz)) ?? []));
    }
    return out;
  };
  for (const e of edgeData) {
    if (e.road.kind !== 'avenue' && e.road.kind !== 'street') continue;
    for (let i = 0; i < e.d.length - 1; i++) {
      const mx = (e.d[i]![0] + e.d[i + 1]![0]) / 2;
      const mz = (e.d[i]![2] + e.d[i + 1]![2]) / 2;
      if (e.d[i]![1] > 0.3) continue; // not on ramps
      if (clearZones.some((z) => inZone(z, mx, mz))) continue;
      if (
        nearby(mx, mz).some(
          (s) => s.road !== e.order && distanceToSegment(mx, mz, s) < s.half + 0.8,
        )
      )
        continue;
      const key = chunkKey(chunkCoord(mx), chunkCoord(mz));
      let entry = chunks.get(key);
      if (!entry) chunks.set(key, (entry = emptyRoads()));
      const buf = entry.pave;
      for (const side of [1, -1] as const) {
        const edge = side === 1 ? e.left : e.right;
        const out = (k: number): Vec3 => [
          edge[k]![0] + e.nrm[k]![0] * side * PAVE_W,
          PAVE_H,
          edge[k]![2] + e.nrm[k]![1] * side * PAVE_W,
        ];
        const inn = (k: number): Vec3 => [edge[k]![0], PAVE_H, edge[k]![2]];
        const base = buf.pos.length / 3;
        // Same winding pattern as the road ribbon: [left, right, next left, next right].
        const quad =
          side === 1
            ? [out(i), inn(i), out(i + 1), inn(i + 1)]
            : [inn(i), out(i), inn(i + 1), out(i + 1)];
        for (const p of quad) buf.pos.push(...p);
        const va = e.dist[i]! / ROAD_TILE;
        const vb = e.dist[i + 1]! / ROAD_TILE;
        buf.uv.push(0, va, 1, va, 0, vb, 1, vb);
        buf.idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
      }
    }
  }

  return { chunks, segments };
}

/** Road pieces in the 3x3 chunk neighbourhood of (cx, cz). */
export function segmentsNear(rg: RoadGeometry, cx: number, cz: number): RoadSegment[] {
  const out: RoadSegment[] = [];
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const s = rg.segments.get(chunkKey(cx + dx, cz + dz));
      if (s) out.push(...s);
    }
  }
  return out;
}

/** Shortest xz distance from a point to a road segment. */
export function distanceToSegment(px: number, pz: number, s: RoadSegment): number {
  const dx = s.bx - s.ax;
  const dz = s.bz - s.az;
  const len2 = dx * dx + dz * dz;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - s.ax) * dx + (pz - s.az) * dz) / len2));
  return Math.hypot(px - (s.ax + dx * t), pz - (s.az + dz * t));
}
