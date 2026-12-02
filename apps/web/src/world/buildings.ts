import * as THREE from 'three';
import type { BoxDef } from '../physics/colliders';
import {
  ARCHETYPES,
  Frame,
  archetypeWeights,
  districtAt,
  pickIndex,
  shopBayFor,
  type ArchetypeId,
  type BuildCtx,
} from './archetypes';
import { addWire, scaffold } from './archetypes/kit';
import { CHUNK_SIZE, OPEN_ZONES, RIVER_HALF_WIDTH, chunkCenter, inZone } from './constants';
import { MeshBuilder } from './meshBuilder';
import { chunkSeed, mulberry32 } from './random';
import { distanceToSegment, type RoadSegment } from './roadGeometry';

export interface BuildingInfo {
  id: ArchetypeId;
  x: number;
  z: number;
  h: number;
  facing: number;
}

export interface ChunkBuildings {
  /** Group holding the facade, shopfront, deco, poster and wire meshes. */
  mesh: THREE.Group;
  /** Geometries to dispose when the chunk unloads. */
  geometries: THREE.BufferGeometry[];
  /** Matching static physics boxes (identical for the full and lite variants). */
  boxes: BoxDef[];
  /** One entry per building, parallel to `boxes`. */
  buildings: BuildingInfo[];
  detail: 'full' | 'lite';
}

export interface BuildOptions {
  /** 'lite' drops balconies, AC boxes, laundry, plants, scaffolds and extra wires. */
  detail?: 'full' | 'lite';
  /** Alpha-tested deco atlas material (falls back to the facade material). */
  deco?: THREE.Material;
  /** Poster atlas material (falls back to the facade material). */
  poster?: THREE.Material;
}

const CELL = 8;
/** Clearance between the carriageway edge and a building face. */
const SETBACK = 3;
const ACCENTS = [0x2f6b3a, 0x1d4f91, 0xa82a1c, 0x2a8a8a, 0x7a4b2a].map((c) => new THREE.Color(c));
const WIRE_MAT = new THREE.LineBasicMaterial({ color: 0x15171a });

/** Direction (0 +z, 1 +x, 2 -z, 3 -x) from a building towards the nearest road piece. */
export function facingToward(
  x: number,
  z: number,
  segs: RoadSegment[],
  fallback: number,
): 0 | 1 | 2 | 3 {
  let best = Infinity;
  let bx = 0;
  let bz = 0;
  for (const s of segs) {
    const dx = s.bx - s.ax;
    const dz = s.bz - s.az;
    const len2 = dx * dx + dz * dz;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / len2));
    const px = s.ax + dx * t;
    const pz = s.az + dz * t;
    const d = Math.hypot(px - x, pz - z) - s.half;
    if (d < best) {
      best = d;
      bx = px - x;
      bz = pz - z;
    }
  }
  if (best > 40) return (Math.floor(fallback * 4) % 4) as 0 | 1 | 2 | 3;
  if (Math.abs(bx) > Math.abs(bz)) return bx > 0 ? 1 : 3;
  return bz > 0 ? 0 : 2;
}

interface Plan {
  arch: number;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  storeys: number;
  facing: 0 | 1 | 2 | 3;
  tint: THREE.Color;
  accent: THREE.Color;
  uOff: number;
  vOff: number;
  shopBay: number;
  scaffold: boolean;
  seed: number;
  cell: [number, number];
}

/**
 * Builds the buildings of one chunk as merged meshes. Every 8 m cell may hold one of twelve
 * archetypes (chosen by district and a per-chunk favourite pair, so streets differ), each with
 * randomised tint, wear, signage and rooftop clutter. Deterministic per chunk. Buildings keep
 * clear of roads, the river promenade and open zones; rooftop wires link neighbours.
 */
export function createBuildings(
  cx: number,
  cz: number,
  segs: RoadSegment[],
  facade: THREE.Material,
  shop: THREE.Material,
  opts: BuildOptions = {},
): ChunkBuildings | null {
  if (cx === 0) return null; // river column
  const detail = opts.detail ?? 'full';
  const full = detail === 'full';
  const rng = mulberry32(chunkSeed(cx, cz));
  const minX = chunkCenter(cx) - CHUNK_SIZE / 2;
  const minZ = chunkCenter(cz) - CHUNK_SIZE / 2;
  const cells = CHUNK_SIZE / CELL;

  // Two favourite building types per chunk make neighbouring streets read differently.
  const favs = [
    ARCHETYPES[Math.floor(rng() * ARCHETYPES.length)]!.id,
    ARCHETYPES[Math.floor(rng() * ARCHETYPES.length)]!.id,
  ];

  const plans: Plan[][] = [];
  for (let i = 0; i < cells; i++) {
    plans.push([]);
    for (let j = 0; j < cells; j++) {
      const skip = rng() < 0.05;
      const cellX = minX + (i + 0.5) * CELL;
      const cellZ = minZ + (j + 0.5) * CELL;
      const arch = pickIndex(archetypeWeights(cellX, cellZ, favs), rng());
      const a = ARCHETYPES[arch]!;
      const p = a.plan(rng);
      const tintU = rng();
      const tintPick = rng();
      const uOff = Math.floor(rng() * 4) / 4;
      const vOff = Math.floor(rng() * 4) / 4;
      const jx = (rng() - 0.5) * 0.7;
      const jz = (rng() - 0.5) * 0.7;
      const faceU = rng();
      const bayU = rng();
      const scaffoldU = rng();
      const accentU = rng();
      const seed = Math.floor(rng() * 4294967296);
      const x = cellX + jx;
      const z = cellZ + jz;
      if (skip || Math.abs(x) < RIVER_HALF_WIDTH + 8) continue;
      if (OPEN_ZONES.some((o) => inZone(o, x, z))) continue;
      const clearance = Math.hypot(p.w, p.d) / 2 + SETBACK;
      if (segs.some((s) => distanceToSegment(x, z, s) < s.half + clearance)) continue;
      const base = a.palette[Math.floor(tintPick * a.palette.length)]!;
      const tint = new THREE.Color(base).multiplyScalar(0.8 + tintU * 0.24);
      plans[i]!.push({
        arch,
        x,
        z,
        ...p,
        facing: facingToward(x, z, segs, faceU),
        tint,
        accent: ACCENTS[Math.floor(accentU * ACCENTS.length)]!,
        uOff,
        vOff,
        shopBay: shopBayFor(a.id, bayU),
        scaffold: scaffoldU < 0.07 && p.storeys >= 3,
        seed,
        cell: [i, j],
      });
    }
  }

  const upper = new MeshBuilder();
  const lower = new MeshBuilder();
  const deco = new MeshBuilder();
  const poster = new MeshBuilder();
  const wires: number[] = [];
  const boxes: BoxDef[] = [];
  const buildings: BuildingInfo[] = [];
  const grid = new Map<string, Plan>();

  for (const p of plans.flat()) {
    const a = ARCHETYPES[p.arch]!;
    const ctx: BuildCtx = {
      upper,
      lower,
      deco,
      poster,
      wires,
      f: new Frame(p.x, p.z, p.facing),
      w: p.w,
      d: p.d,
      h: p.h,
      storeys: p.storeys,
      tint: p.tint,
      accent: p.accent,
      uOff: p.uOff,
      vOff: p.vOff,
      shopBay: p.shopBay,
      r: mulberry32(p.seed),
      full,
      district: districtAt(p.x, p.z),
    };
    a.build(ctx);
    if (full && p.scaffold) scaffold(ctx, p.h);
    const odd = p.facing % 2 === 1;
    boxes.push({
      x: p.x,
      y: p.h / 2,
      z: p.z,
      hx: (odd ? p.d : p.w) / 2,
      hy: p.h / 2,
      hz: (odd ? p.w : p.d) / 2,
    });
    buildings.push({ id: a.id, x: p.x, z: p.z, h: p.h, facing: p.facing });
    grid.set(`${p.cell[0]},${p.cell[1]}`, p);
  }

  // Rooftop-to-rooftop utility wires between neighbouring cells (two strands, one when lite).
  const wr = mulberry32(chunkSeed(cx, cz) ^ 0x5eed);
  const wctx = { wires } as BuildCtx;
  for (const p of grid.values()) {
    for (const [di, dj] of [
      [1, 0],
      [0, 1],
    ] as const) {
      const q = grid.get(`${p.cell[0] + di},${p.cell[1] + dj}`);
      if (!q) continue;
      const strands = full ? 1 + Math.floor(wr() * 3) : 1;
      for (let k = 0; k < strands; k++) {
        const o = (wr() - 0.5) * 3;
        const dx = di ? 1 : 0;
        const dz = dj ? 1 : 0;
        addWire(
          wctx,
          [p.x + (dx ? p.w / 2 : o), p.h + 0.4 - k * 0.25, p.z + (dz ? p.d / 2 : o)],
          [q.x - (dx ? q.w / 2 : -o), q.h + 0.4 - k * 0.25, q.z - (dz ? q.d / 2 : -o)],
          0.6 + wr() * 0.5,
        );
      }
    }
  }

  const geometries: THREE.BufferGeometry[] = [];
  const group = new THREE.Group();
  for (const [builder, mat, cast] of [
    [upper, facade, true],
    [lower, shop, true],
    [deco, opts.deco ?? facade, false],
    [poster, opts.poster ?? facade, false],
  ] as const) {
    const geo = builder.build();
    if (!geo) continue;
    geometries.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  if (wires.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
    geometries.push(g);
    group.add(new THREE.LineSegments(g, WIRE_MAT));
  }
  return geometries.length ? { mesh: group, geometries, boxes, buildings, detail } : null;
}
