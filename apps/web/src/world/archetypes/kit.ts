import * as THREE from 'three';
import { BAY, DECO, SHOP_BAYS, SHOP_H, STOREY, atlasCell } from '../facade';
import type { MeshBuilder } from '../meshBuilder';
import { posterUV, type PosterKind } from '../posters';
import type { BuildCtx, V3 } from './types';

export const col = (hex: number): THREE.Color => new THREE.Color(hex);
export const WHITE = col(0xe4ddcd);
export const CREAM = col(0xdcd0b0);
export const TRIM = col(0xb7b09f);
export const ROOF = col(0x77726a);
export const DARK = col(0x1d1d1d);
export const IRON = col(0x2a2d31);
export const TANKS = [col(0x1f2327), col(0x2d5a88), col(0x1f2327), col(0xd8d8d0)];

/** Centre of the plain white deco cell: used for single-colour boxes in the deco mesh. */
const plainCell = atlasCell(DECO.plain);
export const DECO_PLAIN: [number, number] = [
  (plainCell[0] + plainCell[2]) / 2,
  (plainCell[1] + plainCell[3]) / 2,
];

export type Side = 'front' | 'back' | 'left' | 'right';

/** Axis-aligned (after rotation) box in local coordinates. */
export function box(
  c: BuildCtx,
  b: MeshBuilder,
  lx0: number,
  y0: number,
  lz0: number,
  lx1: number,
  y1: number,
  lz1: number,
  color: THREE.Color,
  texel?: [number, number],
): void {
  const p = c.f.pt(lx0, y0, lz0);
  const q = c.f.pt(lx1, y1, lz1);
  b.solid(
    [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.min(p[2], q[2])],
    [Math.max(p[0], q[0]), Math.max(p[1], q[1]), Math.max(p[2], q[2])],
    color,
    texel,
  );
}

/** Corners (local) of a wall strip, bottom-left first as seen from outside. */
export function wallCorners(
  c: BuildCtx,
  side: Side,
  y0: number,
  y1: number,
  inset = 0,
): [V3, V3, V3, V3] {
  const hx = c.w / 2;
  const hz = c.d / 2;
  switch (side) {
    case 'front':
      return [
        [-hx, y0, hz - inset],
        [hx, y0, hz - inset],
        [hx, y1, hz - inset],
        [-hx, y1, hz - inset],
      ];
    case 'back':
      return [
        [hx, y0, -hz],
        [-hx, y0, -hz],
        [-hx, y1, -hz],
        [hx, y1, -hz],
      ];
    case 'right':
      return [
        [hx, y0, hz],
        [hx, y0, -hz],
        [hx, y1, -hz],
        [hx, y1, hz],
      ];
    case 'left':
      return [
        [-hx, y0, -hz],
        [-hx, y0, hz],
        [-hx, y1, hz],
        [-hx, y1, -hz],
      ];
  }
}

export const sideLength = (c: BuildCtx, side: Side): number =>
  side === 'front' || side === 'back' ? c.w : c.d;

/** Writes a local-space quad (corners CCW seen from outside). */
export function lquad(
  c: BuildCtx,
  b: MeshBuilder,
  corners: [V3, V3, V3, V3],
  uvs: [number, number][],
  color: THREE.Color,
): void {
  b.quadAuto(corners.map((p) => c.f.pt(p[0], p[1], p[2])) as [V3, V3, V3, V3], uvs, color);
}

/** Writes a local-space triangle. */
export function ltri(
  c: BuildCtx,
  b: MeshBuilder,
  a: V3,
  bb: V3,
  cc: V3,
  uvs: [number, number][],
  color: THREE.Color,
): void {
  b.tri(c.f.pt(...a), c.f.pt(...bb), c.f.pt(...cc), uvs, color);
}

const rectUV = (r: [number, number, number, number]): [number, number][] => [
  [r[0], r[1]],
  [r[2], r[1]],
  [r[2], r[3]],
  [r[0], r[3]],
];

/** Weathered facade strip using the tiled upper-wall texture. */
export function upperWall(
  c: BuildCtx,
  side: Side,
  y0: number,
  y1: number,
  color: THREE.Color = c.tint,
  inset = 0,
): void {
  const bays = Math.max(1, Math.round(sideLength(c, side) / BAY));
  const u0 = c.uOff;
  const u1 = u0 + bays / 4;
  const v0 = c.vOff;
  const v1 = v0 + (y1 - y0) / (STOREY * 4);
  lquad(
    c,
    c.upper,
    wallCorners(c, side, y0, y1, inset),
    [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ],
    color,
  );
}

/** Shopfront strip (SHOP_H tall) using a run of consecutive bays of the shop texture. */
export function shopWall(c: BuildCtx, side: Side, inset = 0, color: THREE.Color = WHITE): void {
  const bays = Math.max(1, Math.round(sideLength(c, side) / BAY));
  // Corner sides continue the run so a two-sided shop reads as one business.
  const start =
    (c.shopBay + (side === 'front' ? 0 : side === 'right' ? bays : 2 * bays)) % SHOP_BAYS;
  const u0 = start / SHOP_BAYS;
  const u1 = u0 + bays / SHOP_BAYS;
  lquad(
    c,
    c.lower,
    wallCorners(c, side, 0, SHOP_H, inset),
    [
      [u0, 0],
      [u1, 0],
      [u1, 1],
      [u0, 1],
    ],
    color,
  );
}

/** Local (lx, lz) of the point `s` metres along a wall (from its bottom-left) and `out` metres off it. */
export function sp(c: BuildCtx, side: Side, s: number, out = 0): [number, number] {
  const hx = c.w / 2;
  const hz = c.d / 2;
  switch (side) {
    case 'front':
      return [s - hx, hz + out];
    case 'back':
      return [hx - s, -hz - out];
    case 'right':
      return [hx + out, hz - s];
    case 'left':
      return [-hx - out, s - hz];
  }
}

/** Textured rectangle parallel to a wall, `out` metres in front of it. */
export function panel(
  c: BuildCtx,
  b: MeshBuilder,
  side: Side,
  s0: number,
  s1: number,
  y0: number,
  y1: number,
  uv: [number, number, number, number],
  color: THREE.Color,
  out: number,
): void {
  const [x0, z0] = sp(c, side, s0, out);
  const [x1, z1] = sp(c, side, s1, out);
  lquad(
    c,
    b,
    [
      [x0, y0, z0],
      [x1, y0, z1],
      [x1, y1, z1],
      [x0, y1, z0],
    ],
    rectUV(uv),
    color,
  );
}

/** Deco-atlas rectangle on a wall plane. */
export function decoPanel(
  c: BuildCtx,
  side: Side,
  s0: number,
  s1: number,
  y0: number,
  y1: number,
  cell: number,
  color: THREE.Color = WHITE,
  out = 0.04,
): void {
  panel(c, c.deco, side, s0, s1, y0, y1, atlasCell(cell), color, out);
}

/** Poster-atlas rectangle on a wall plane. */
export function posterPanel(
  c: BuildCtx,
  side: Side,
  s0: number,
  s1: number,
  y0: number,
  y1: number,
  kind: PosterKind,
  index: number,
  out = 0.05,
  color: THREE.Color = WHITE,
): void {
  panel(c, c.poster, side, s0, s1, y0, y1, posterUV(kind, index), color, out);
}

/** Free-standing deco quad (local corners). */
export function decoQuad(
  c: BuildCtx,
  corners: [V3, V3, V3, V3],
  cell: number,
  color: THREE.Color = WHITE,
  mesh: MeshBuilder = c.deco,
): void {
  lquad(c, mesh, corners, rectUV(atlasCell(cell)), color);
}

/** Roof slab, parapet and cornice (flat roof). Returns nothing; `gaps` makes broken parapets. */
export function flatRoof(
  c: BuildCtx,
  y: number,
  color: THREE.Color = ROOF,
  parapet = 0.75,
  gaps = 0,
): void {
  const hx = c.w / 2;
  const hz = c.d / 2;
  const t = 0.28;
  box(c, c.upper, -hx, y, -hz, hx, y + 0.06, hz, color);
  const walls: [number, number, number, number][] = [
    [-hx, hz - t, hx, hz],
    [-hx, -hz, hx, -hz + t],
    [-hx, -hz, -hx + t, hz],
    [hx - t, -hz, hx, hz],
  ];
  for (const [x0, z0, x1, z1] of walls) {
    if (gaps > 0 && c.r() < gaps) continue; // broken parapet
    box(c, c.upper, x0, y, z0, x1, y + parapet, z1, TRIM);
  }
  // Cornice band projecting slightly under the roof edge.
  const o = 0.12;
  box(c, c.upper, -hx - o, y - 0.28, hz, hx + o, y, hz + o, TRIM);
}

/** Water tank on a stand, plus an optional stair-head and antenna. */
export function roofClutter(c: BuildCtx, y: number, tanks = 1): void {
  const hx = c.w / 2;
  for (let i = 0; i < tanks; i++) {
    const tx = (c.r() - 0.5) * (c.w - 2.4);
    const tz = (c.r() - 0.5) * (c.d - 2.4);
    const color = TANKS[Math.floor(c.r() * TANKS.length)]!;
    box(c, c.upper, tx - 0.7, y, tz - 0.7, tx - 0.55, y + 0.5, tz - 0.55, IRON);
    box(c, c.upper, tx + 0.55, y, tz + 0.55, tx + 0.7, y + 0.5, tz + 0.7, IRON);
    box(c, c.upper, tx - 0.7, y, tz + 0.55, tx - 0.55, y + 0.5, tz + 0.7, IRON);
    box(c, c.upper, tx + 0.55, y, tz - 0.7, tx + 0.7, y + 0.5, tz - 0.55, IRON);
    const p = c.f.pt(tx, y + 0.5, tz);
    c.upper.cylinder(p[0], p[1], p[2], 0.82, 1.15, 9, color);
    c.upper.cylinder(p[0], p[1] + 1.15, p[2], 0.84, 0.12, 9, IRON, undefined, 0.5);
  }
  box(c, c.upper, -1.3, y, -1.0, 0.4, y + 2.4, 1.0, c.tint); // stair-head
  box(c, c.upper, -1.4, y + 2.4, -1.1, 0.5, y + 2.52, 1.1, TRIM);
  if (c.r() < 0.5) box(c, c.upper, hx - 1.2, y, -0.05, hx - 1.1, y + 4, 0.05, WHITE); // antenna
}

/** Roof-edge utility wires to neighbouring rooftops (recorded as segment endpoints). */
export function addWire(c: BuildCtx, from: V3, to: V3, sag = 0.5): void {
  const n = 6;
  const pt = (t: number): V3 => [
    from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * sag,
    from[2] + (to[2] - from[2]) * t,
  ];
  for (let i = 0; i < n; i++) c.wires.push(...pt(i / n), ...pt((i + 1) / n));
}

/** Box spanning s0..s1 along a wall and out0..out1 off it. */
export function wallBox(
  c: BuildCtx,
  b: MeshBuilder,
  side: Side,
  s0: number,
  s1: number,
  out0: number,
  out1: number,
  y0: number,
  y1: number,
  color: THREE.Color,
  texel?: [number, number],
): void {
  const [x0, z0] = sp(c, side, s0, out0);
  const [x1, z1] = sp(c, side, s1, out1);
  box(c, b, x0, y0, z0, x1, y1, z1, color, texel);
}

/** Balcony slab with an iron-lace rail (and optional potted plants) along s0..s1 of a wall. */
export function balcony(
  c: BuildCtx,
  side: Side,
  s0: number,
  s1: number,
  y: number,
  depth = 0.95,
  lace = true,
  plants = false,
): void {
  wallBox(c, c.upper, side, s0, s1, 0, depth, y, y + 0.16, TRIM);
  if (!c.full) return;
  if (lace) decoPanel(c, side, s0, s1, y + 0.16, y + 1.05, DECO.lace, WHITE, depth);
  if (plants)
    decoPanel(c, side, s0 + 0.1, s1 - 0.1, y + 0.16, y + 1.0, DECO.plants, WHITE, depth - 0.2);
}

/** Window AC box hanging on a wall at height y. */
export function acBox(c: BuildCtx, side: Side, s: number, y: number): void {
  wallBox(c, c.upper, side, s - 0.4, s + 0.4, 0, 0.5, y, y + 0.5, col(0xc8c5bb));
}

/** Bamboo scaffolding with green netting on the front of a building. */
export function scaffold(c: BuildCtx, topY: number): void {
  const hx = c.w / 2;
  const hz = c.d / 2;
  const bamboo = col(0xb89a52);
  const out = 0.55;
  const n = Math.max(3, Math.round(c.w / 1.6));
  const step = c.w / n;
  for (let i = 0; i <= n; i++) {
    const lx = -hx + i * step;
    box(c, c.upper, lx - 0.04, 0, hz + out - 0.04, lx + 0.04, topY, hz + out + 0.04, bamboo);
    box(c, c.upper, lx - 0.03, 0, hz + 0.03, lx + 0.03, topY, hz + 0.09, bamboo);
  }
  for (let y = 1.2; y < topY; y += 1.9) {
    box(c, c.upper, -hx, y, hz + out - 0.05, hx, y + 0.07, hz + out + 0.05, bamboo);
    box(c, c.upper, -hx, y - 0.02, hz, hx, y + 0.05, hz + out, col(0x8a6a3a));
  }
  if (c.full) {
    const bays = Math.round(c.w / 1.8);
    for (let i = 0; i < bays; i++) {
      if (c.r() < 0.45) continue;
      const y0 = 1.3 + Math.floor(c.r() * Math.max(1, (topY - 3) / 1.9)) * 1.9;
      const x0 = -hx + (i * c.w) / bays;
      decoQuad(
        c,
        [
          [x0, y0, hz + out + 0.07],
          [x0 + c.w / bays, y0, hz + out + 0.07],
          [x0 + c.w / bays, y0 + 1.8, hz + out + 0.07],
          [x0, y0 + 1.8, hz + out + 0.07],
        ],
        DECO.net,
      );
    }
  }
}

/** A hand-painted wall advertisement on a blank side wall. */
export function wallAd(c: BuildCtx, side: Side, y0: number): void {
  const len = sideLength(c, side);
  const w = Math.min(len - 1, 4.8);
  const s0 = (len - w) / 2;
  posterPanel(
    c,
    side,
    s0,
    s0 + w,
    y0,
    y0 + (w * 192) / 512,
    'ad',
    Math.floor(c.r() * 8),
    0.05,
    col(0xe6dccb),
  );
}

/** Downward-facing quad (soffit / ceiling) between local corners at height y. */
export function ceilingQuad(
  c: BuildCtx,
  b: MeshBuilder,
  y: number,
  lx0: number,
  lz0: number,
  lx1: number,
  lz1: number,
  color: THREE.Color,
): void {
  const t = DECO_PLAIN;
  lquad(
    c,
    b,
    [
      [lx0, y, lz0],
      [lx1, y, lz0],
      [lx1, y, lz1],
      [lx0, y, lz1],
    ],
    [t, t, t, t],
    color,
  );
}

/**
 * Pitched tile/tin roof over the whole footprint with the ridge along local x (front and back
 * slopes) and gable ends filled with wall colour. `cell` is a deco-atlas cell.
 */
export function gableRoof(
  c: BuildCtx,
  y: number,
  rise: number,
  over: number,
  cell: number,
  color: THREE.Color,
  gable: THREE.Color = c.tint,
): void {
  const hx = c.w / 2 + over;
  const hz = c.d / 2;
  const hzo = hz + over;
  const r = atlasCell(cell);
  const uv = rectUV(r);
  lquad(
    c,
    c.deco,
    [
      [-hx, y, hzo],
      [hx, y, hzo],
      [hx, y + rise, 0],
      [-hx, y + rise, 0],
    ],
    uv,
    color,
  );
  lquad(
    c,
    c.deco,
    [
      [hx, y, -hzo],
      [-hx, y, -hzo],
      [-hx, y + rise, 0],
      [hx, y + rise, 0],
    ],
    uv,
    color,
  );
  const t = DECO_PLAIN;
  const hw = c.w / 2;
  ltri(c, c.upper, [-hw, y, -hz], [-hw, y, hz], [-hw, y + rise, 0], [t, t, t], gable);
  ltri(c, c.upper, [hw, y, hz], [hw, y, -hz], [hw, y + rise, 0], [t, t, t], gable);
}

/** Coarse exposed-brick/plaster wall split into panels so the pattern keeps a sane scale. */
export function brickWall(
  c: BuildCtx,
  side: Side,
  y0: number,
  y1: number,
  color: THREE.Color,
): void {
  const len = sideLength(c, side);
  const nx = Math.max(1, Math.round(len / 3.5));
  const ny = Math.max(1, Math.round((y1 - y0) / 2.3));
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++)
      decoPanel(
        c,
        side,
        (i * len) / nx,
        ((i + 1) * len) / nx,
        y0 + ((y1 - y0) * j) / ny,
        y0 + ((y1 - y0) * (j + 1)) / ny,
        DECO.brick,
        color,
        0,
      );
}

/** Window centre/size of facade-texture window `k` of a wall (matches the painted tile). */
export function windowRect(
  c: BuildCtx,
  side: Side,
  k: number,
  floorY: number,
): { s0: number; s1: number; y0: number; y1: number } {
  const len = sideLength(c, side);
  const bays = Math.max(1, Math.round(len / BAY));
  const bw = len / bays;
  const centre = (k + 0.5) * bw;
  return {
    s0: centre - bw * 0.3,
    s1: centre + bw * 0.3,
    y0: floorY + STOREY * 0.17,
    y1: floorY + STOREY * 0.83,
  };
}

export { SHOP_H, STOREY, BAY };
