import * as THREE from 'three';
import { LANDMARK_BY_ID } from '../../landmarkIds';
import type { LandmarkSite } from '../../landmarkTypes';
import { makeBoard } from '../boards';
import { Builder, std } from '../builder';
import type { GlowSet } from '../glow';

/**
 * Shared toolkit for the group-B landmarks: a batching helper (everything decorative becomes an
 * InstancedMesh per material, so a whole landmark costs a handful of draw calls), a palette, and
 * small recipes (columns, windows, steps, trees, railings...). All coordinates are local to the
 * landmark: x east, z south, +z is the front, y is world height.
 */

type Kind =
  | 'box'
  | 'cyl'
  | 'sph'
  | 'hemi'
  | 'cone3'
  | 'cone4'
  | 'cone6'
  | 'cone12'
  | 'prism'
  | 'disc'
  | 'torus';

const geoCache = new Map<Kind, THREE.BufferGeometry>();
function geoFor(kind: Kind): THREE.BufferGeometry {
  const hit = geoCache.get(kind);
  if (hit) return hit;
  let g: THREE.BufferGeometry;
  switch (kind) {
    case 'box':
      g = new THREE.BoxGeometry(1, 1, 1);
      break;
    case 'cyl':
      g = new THREE.CylinderGeometry(1, 1, 1, 14);
      break;
    case 'sph':
      g = new THREE.SphereGeometry(1, 12, 8);
      break;
    case 'hemi':
      g = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
      break;
    case 'cone3':
      g = new THREE.ConeGeometry(1, 1, 3);
      break;
    case 'cone4':
      g = new THREE.ConeGeometry(1, 1, 4);
      break;
    case 'cone6':
      g = new THREE.ConeGeometry(1, 1, 6);
      break;
    case 'cone12':
      g = new THREE.ConeGeometry(1, 1, 12);
      break;
    case 'prism': {
      const s = new THREE.Shape();
      s.moveTo(-0.5, -0.5);
      s.lineTo(0.5, -0.5);
      s.lineTo(0, 0.5);
      s.closePath();
      g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
      g.translate(0, 0, -0.5);
      break;
    }
    case 'disc':
      g = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
      break;
    case 'torus':
      g = new THREE.TorusGeometry(1, 0.04, 6, 40);
      break;
  }
  geoCache.set(kind, g);
  return g;
}

type Rot = readonly [rx: number, ry: number, rz: number];

interface Item {
  kind: Kind;
  mat: THREE.Material;
  m: THREE.Matrix4;
}

/** Collects primitives and flushes them as one InstancedMesh per (shape, material). */
export class Batch {
  private readonly items: Item[] = [];
  private readonly o = new THREE.Object3D();

  /** (ox, oz) = world position of the landmark centre; the Builder group is moved there. */
  constructor(
    readonly b: Builder,
    readonly ox: number,
    readonly oz: number,
  ) {
    b.group.position.set(ox, 0, oz);
  }

  private add(
    kind: Kind,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    rot?: Rot,
  ): void {
    const o = this.o;
    o.position.set(x, y, z);
    o.rotation.set(rot?.[0] ?? 0, rot?.[1] ?? 0, rot?.[2] ?? 0);
    o.scale.set(sx, sy, sz);
    o.updateMatrix();
    this.items.push({ kind, mat, m: o.matrix.clone() });
  }

  /** Box centred at (x, y, z). solid = also adds a (axis-aligned) physics collider. */
  box(
    mat: THREE.Material,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    solid = false,
    rot?: Rot,
  ): void {
    if (solid) {
      this.b.boxes.push({
        x: this.ox + x,
        y,
        z: this.oz + z,
        hx: w / 2,
        hy: h / 2,
        hz: d / 2,
      });
    }
    this.add('box', mat, x, y, z, w, h, d, rot);
  }

  /** Invisible collider only (e.g. a lake edge). */
  collider(w: number, h: number, d: number, x: number, y: number, z: number): void {
    this.b.boxes.push({ x: this.ox + x, y, z: this.oz + z, hx: w / 2, hy: h / 2, hz: d / 2 });
  }

  /** Cylinder of radius r and length h, centred at (x, y, z). */
  cyl(mat: THREE.Material, r: number, h: number, x: number, y: number, z: number, rot?: Rot): void {
    this.add('cyl', mat, x, y, z, r, h, r, rot);
  }

  /** Cylinder with a solid collider (square bounds). */
  cylSolid(mat: THREE.Material, r: number, h: number, x: number, y: number, z: number): void {
    this.b.boxes.push({ x: this.ox + x, y, z: this.oz + z, hx: r, hy: h / 2, hz: r });
    this.cyl(mat, r, h, x, y, z);
  }

  ell(mat: THREE.Material, rx: number, ry: number, rz: number, x: number, y: number, z: number) {
    this.add('sph', mat, x, y, z, rx, ry, rz);
  }

  sph(mat: THREE.Material, r: number, x: number, y: number, z: number): void {
    this.add('sph', mat, x, y, z, r, r, r);
  }

  /** Upper hemisphere of radius r and height h sitting on yBase. */
  dome(mat: THREE.Material, r: number, h: number, x: number, yBase: number, z: number): void {
    this.add('hemi', mat, x, yBase, z, r, h, r);
  }

  /** Cone (centre at y). seg = 3, 4, 6 or 12. Four-sided cones are turned to line up with boxes. */
  cone(
    mat: THREE.Material,
    r: number,
    h: number,
    x: number,
    y: number,
    z: number,
    seg: 3 | 4 | 6 | 12 = 12,
  ): void {
    const kind = seg === 3 ? 'cone3' : seg === 4 ? 'cone4' : seg === 6 ? 'cone6' : 'cone12';
    this.add(kind, mat, x, y, z, r, h, r, [0, seg === 4 ? Math.PI / 4 : 0, 0]);
  }

  /** Square pyramid with the given base side. */
  pyramid(mat: THREE.Material, side: number, h: number, x: number, y: number, z: number): void {
    this.cone(mat, side / Math.SQRT2, h, x, y, z, 4);
  }

  /** Triangular prism: gable seen from +z (width w, height h), ridge running along z for depth d. */
  prism(
    mat: THREE.Material,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    ry = 0,
  ): void {
    this.add('prism', mat, x, y, z, w, h, d, [0, ry, 0]);
  }

  /** Flat (elliptical) disc lying at height y. */
  disc(mat: THREE.Material, rx: number, rz: number, x: number, y: number, z: number): void {
    this.add('disc', mat, x, y, z, rx, 1, rz);
  }

  /** Thin ring (tube radius = 4% of r) in the xy plane unless rotated. */
  torus(mat: THREE.Material, r: number, x: number, y: number, z: number, rot?: Rot): void {
    this.add('torus', mat, x, y, z, r, r, r, rot);
  }

  /** Thin bar between two points (cables, rails, bamboo). */
  bar(
    mat: THREE.Material,
    t: number,
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
  ): void {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dy, dz);
    const q = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(dx, dy, dz).normalize(),
    );
    const e = new THREE.Euler().setFromQuaternion(q);
    this.add('cyl', mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, t, len, t, [e.x, e.y, e.z]);
  }

  /** Turns everything collected so far into InstancedMeshes on the Builder group. */
  flush(): Builder {
    const groups = new Map<string, Item[]>();
    for (const it of this.items) {
      const key = `${it.kind}|${it.mat.uuid}`;
      const list = groups.get(key);
      if (list) list.push(it);
      else groups.set(key, [it]);
    }
    for (const list of groups.values()) {
      const first = list[0]!;
      const mesh = new THREE.InstancedMesh(geoFor(first.kind), first.mat, list.length);
      list.forEach((it, i) => mesh.setMatrixAt(i, it.m));
      mesh.instanceMatrix.needsUpdate = true;
      const lit = first.mat instanceof THREE.MeshBasicMaterial;
      mesh.castShadow = !lit && first.kind !== 'disc';
      mesh.receiveShadow = !lit;
      mesh.name = first.kind;
      this.b.group.add(mesh);
    }
    this.items.length = 0;
    return this.b;
  }
}

/** Shared palette. Self-lit materials come from the GlowSet so they brighten at night. */
export interface Kit {
  glow: GlowSet;
  stone: THREE.Material;
  cream: THREE.Material;
  ochre: THREE.Material;
  brick: THREE.Material;
  brickDark: THREE.Material;
  redBrown: THREE.Material;
  sandstone: THREE.Material;
  concrete: THREE.Material;
  concreteDark: THREE.Material;
  slate: THREE.Material;
  steel: THREE.Material;
  roofRed: THREE.Material;
  copper: THREE.Material;
  dark: THREE.Material;
  glassDark: THREE.Material;
  win: THREE.Material;
  glassLit: THREE.Material;
  gold: THREE.Material;
  lantern: THREE.Material;
  lampBulb: THREE.Material;
  sigGreen: THREE.Material;
  fire: THREE.Material;
  green: THREE.Material;
  greens: THREE.Material[];
  grass: THREE.Material;
  path: THREE.Material;
  asphalt: THREE.Material;
  marking: THREE.Material;
  water: THREE.Material;
  waterDeep: THREE.Material;
  wood: THREE.Material;
  woodDark: THREE.Material;
  trunk: THREE.Material;
  bamboo: THREE.Material;
  straw: THREE.Material;
  thatch: THREE.Material;
  clay: THREE.Material;
  clayDry: THREE.Material;
  skin: THREE.Material;
  sari: THREE.Material;
  red: THREE.Material;
  white: THREE.Material;
  black: THREE.Material;
  marigold: THREE.Material;
  marigoldY: THREE.Material;
  blue: THREE.Material;
  teal: THREE.Material;
  accents: THREE.Material[];
  /** Self-lit hoarding panels in bold colours. */
  hoard: THREE.Material[];
}

export function makeKit(glow: GlowSet): Kit {
  return {
    glow,
    stone: std(0xd8d0bc, 0.75),
    cream: std(0xe6dbbd, 0.8),
    ochre: std(0xd7b567, 0.85),
    brick: std(0xa0402e, 0.9),
    brickDark: std(0x7a2c22, 0.9),
    redBrown: std(0x86493a, 0.9),
    sandstone: std(0xb88f66, 0.9),
    concrete: std(0xc2c1bb, 0.9),
    concreteDark: std(0x8d8e8c, 0.9),
    slate: std(0x474c55, 0.8),
    steel: std(0x6b737c, 0.5, 0.4),
    roofRed: std(0x8f3b2a, 0.85),
    copper: std(0x4f8a78, 0.6, 0.3),
    dark: std(0x232a30, 0.6),
    glassDark: std(0x1f2b35, 0.25, 0.35),
    win: glow.make(0xffd88a, 0.28, 1.7),
    glassLit: glow.make(0x9fd0e8, 0.5, 1.5),
    gold: glow.make(0xffc94a, 0.95, 1.6),
    lantern: glow.make(0xff3a24, 0.85, 2.3),
    lampBulb: glow.make(0xfff0c0, 0.7, 2.6),
    sigGreen: glow.make(0x35e06a, 0.7, 2),
    fire: glow.make(0xff8a2a, 0.9, 2.2),
    green: std(0x3e6b2e, 1),
    greens: [std(0x3e6b2e, 1), std(0x58853a, 1), std(0x2f5a2c, 1), std(0x6b8f3e, 1)],
    grass: std(0x4f7a3a, 1),
    path: std(0xcfc5ad, 1),
    asphalt: std(0x3a3d42, 0.95),
    marking: std(0xe9e4d0, 0.9),
    water: std(0x2f6f80, 0.08, 0.15),
    waterDeep: std(0x1f4f63, 0.08, 0.15),
    wood: std(0x8a5a2e, 0.9),
    woodDark: std(0x5a3a22, 0.9),
    trunk: std(0x5b4130, 1),
    bamboo: std(0xc4a257, 0.9),
    straw: std(0xdcc06a, 1),
    thatch: std(0xb99a52, 1),
    clay: std(0x9a6a48, 1),
    clayDry: std(0xbd8f66, 1),
    skin: std(0xd9843c, 0.7),
    sari: std(0xc4162a, 0.7),
    red: std(0xb3262a, 0.7),
    white: std(0xdedbd0, 0.7),
    black: std(0x151515, 0.8),
    marigold: std(0xf59a14, 0.9),
    marigoldY: std(0xffc928, 0.9),
    blue: std(0x2457a6, 0.7),
    teal: std(0x1f8a8a, 0.7),
    hoard: [0xd9362a, 0x2a7bd6, 0xf0b323, 0x3fae5a, 0xb04ac2, 0xf07a2a].map((c) =>
      glow.make(c, 0.75, 1.7),
    ),
    accents: [
      std(0xc4382a, 0.8),
      std(0x2d6e9e, 0.8),
      std(0xe0a526, 0.8),
      std(0x3f8f4f, 0.8),
      std(0x8a3f9a, 0.8),
      std(0xe0662a, 0.8),
    ],
  };
}

/** Starts a landmark: a Builder named after the site plus a Batch rooted at the site centre. */
export function begin(s: LandmarkSite): Batch {
  return new Batch(new Builder(s.id), s.x, s.z);
}

/** Bengali + English name of a registered landmark. */
export const infoOf = (id: string): { bengali: string; english: string } =>
  LANDMARK_BY_ID[id] ?? { bengali: id, english: id };

/** Hash-based pseudo random in [0, 1) for stable decoration. */
export const hash = (n: number): number => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Name board facing +z. Built from makeBoard; optionally on two posts. */
export function nameBoard(
  p: Batch,
  k: Kit,
  s: { bengali: string; english: string },
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  posts = false,
): void {
  const board = makeBoard(k.glow, s.bengali, s.english, w, h);
  board.position.set(x, y, z);
  p.b.group.add(board);
  if (posts) {
    for (const sx of [-1, 1])
      p.cyl(k.steel, 0.14, y + h / 2, x + sx * (w / 2 - 0.4), (y + h / 2) / 2, z - 0.1);
    p.box(k.dark, w + 0.3, h + 0.3, 0.12, x, y, z - 0.09);
  } else {
    p.box(k.dark, w + 0.3, h + 0.3, 0.12, x, y, z - 0.09);
  }
}

/** Row of columns with base and capital along x at depth z. */
export function colonnade(
  p: Batch,
  mat: THREE.Material,
  n: number,
  xa: number,
  xb: number,
  y0: number,
  h: number,
  z: number,
  r = 0.55,
): void {
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? (xa + xb) / 2 : xa + ((xb - xa) * i) / (n - 1);
    p.cyl(mat, r, h, x, y0 + h / 2, z);
    p.box(mat, r * 2.6, 0.35, r * 2.6, x, y0 + 0.17, z);
    p.box(mat, r * 2.8, 0.4, r * 2.8, x, y0 + h - 0.2, z);
  }
}

/** Windows on one face. face S/N run along x at z = fixed; E/W run along z at x = fixed. */
export function windowGrid(
  p: Batch,
  k: Kit,
  o: {
    face: 'S' | 'N' | 'E' | 'W';
    from: number;
    to: number;
    fixed: number;
    cols: number;
    y0: number;
    y1: number;
    rows: number;
    w: number;
    h: number;
    frame?: THREE.Material;
    arched?: boolean;
    seed?: number;
  },
): void {
  const alongX = o.face === 'S' || o.face === 'N';
  const sign = o.face === 'S' || o.face === 'E' ? 1 : -1;
  for (let r = 0; r < o.rows; r++) {
    const y = o.rows === 1 ? (o.y0 + o.y1) / 2 : o.y0 + ((o.y1 - o.y0) * r) / (o.rows - 1);
    for (let c = 0; c < o.cols; c++) {
      const t = o.cols === 1 ? (o.from + o.to) / 2 : o.from + ((o.to - o.from) * c) / (o.cols - 1);
      const lit = hash(c * 7 + r * 13 + (o.seed ?? 0)) > 0.28;
      const mat = lit ? k.win : k.glassDark;
      const d = 0.16;
      const off = sign * 0.1;
      if (alongX) {
        if (o.frame) p.box(o.frame, o.w + 0.7, o.h + 0.7, 0.1, t, y, o.fixed + off * 0.4);
        p.box(mat, o.w, o.h, d, t, y, o.fixed + off);
        if (o.arched) p.cyl(mat, o.w / 2, d, t, y + o.h / 2, o.fixed + off, [Math.PI / 2, 0, 0]);
      } else {
        if (o.frame) p.box(o.frame, 0.1, o.h + 0.7, o.w + 0.7, o.fixed + off * 0.4, y, t);
        p.box(mat, d, o.h, o.w, o.fixed + off, y, t);
        if (o.arched) p.cyl(mat, o.w / 2, d, o.fixed + off, y + o.h / 2, t, [0, 0, Math.PI / 2]);
      }
    }
  }
}

/** Pointed (Gothic) windows on a south face: box plus a small prism on top. */
export function gothicWindows(
  p: Batch,
  k: Kit,
  o: {
    from: number;
    to: number;
    z: number;
    cols: number;
    y0: number;
    y1: number;
    rows: number;
    w: number;
    h: number;
    seed?: number;
    frame?: THREE.Material;
  },
): void {
  for (let r = 0; r < o.rows; r++) {
    const y = o.rows === 1 ? o.y0 : o.y0 + ((o.y1 - o.y0) * r) / (o.rows - 1);
    for (let c = 0; c < o.cols; c++) {
      const x = o.cols === 1 ? (o.from + o.to) / 2 : o.from + ((o.to - o.from) * c) / (o.cols - 1);
      const lit = hash(c * 5 + r * 11 + (o.seed ?? 0)) > 0.25;
      const mat = lit ? k.win : k.glassDark;
      if (o.frame) {
        p.box(o.frame, o.w + 0.6, o.h + 0.5, 0.1, x, y, o.z);
        p.prism(o.frame, o.w + 0.6, o.w * 0.95 + 0.4, 0.1, x, y + o.h / 2 + o.w * 0.45, o.z);
      }
      p.box(mat, o.w, o.h, 0.18, x, y, o.z + 0.05);
      p.prism(mat, o.w, o.w * 0.95, 0.18, x, y + o.h / 2 + o.w * 0.47, o.z + 0.05);
    }
  }
}

/** Decorative, collidable steps rising toward -z, ending in a solid platform. */
export function steps(
  p: Batch,
  mat: THREE.Material,
  w: number,
  x: number,
  zFront: number,
  n: number,
  rise = 0.17,
  tread = 0.55,
  platformDepth = 0,
): number {
  for (let i = 0; i < n; i++) {
    const h = (i + 1) * rise;
    p.box(mat, w, h, tread, x, h / 2, zFront - i * tread - tread / 2, true);
  }
  const top = n * rise;
  if (platformDepth > 0) {
    p.box(mat, w, top, platformDepth, x, top / 2, zFront - n * tread - platformDepth / 2, true);
  }
  return top;
}

export function tree(p: Batch, k: Kit, x: number, z: number, s = 1): void {
  const i = Math.floor(hash(x * 3.1 + z * 1.7) * 4);
  const g = k.greens[i]!;
  p.cylSolid(k.trunk, 0.32 * s, 3.2 * s, x, 1.6 * s, z);
  p.ell(g, 2.1 * s, 1.7 * s, 2.1 * s, x, 4.3 * s, z);
  p.ell(k.greens[(i + 1) % 4]!, 1.5 * s, 1.2 * s, 1.5 * s, x + 0.8 * s, 5.5 * s, z - 0.4 * s);
}

export function shrub(p: Batch, k: Kit, x: number, z: number, s = 1): void {
  p.ell(k.greens[Math.floor(hash(x + z * 2.3) * 4)]!, 0.9 * s, 0.6 * s, 0.9 * s, x, 0.5 * s, z);
}

export function lamp(p: Batch, k: Kit, x: number, z: number, h = 5): void {
  p.cyl(k.dark, 0.09, h, x, h / 2, z);
  p.sph(k.lampBulb, 0.28, x, h + 0.2, z);
}

export function bench(p: Batch, k: Kit, x: number, z: number, ry = 0): void {
  p.box(k.wood, 1.8, 0.12, 0.5, x, 0.5, z, false, [0, ry, 0]);
  p.box(k.wood, 1.8, 0.45, 0.1, x, 0.8, z, false, [0, ry, 0]);
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  for (const e of [-0.75, 0.75])
    p.box(k.dark, 0.1, 0.5, 0.45, x + c * e, 0.25, z - s * e, false, [0, ry, 0]);
}

/** Straight railing between two points: top rail, mid rail, posts. */
export function railing(
  p: Batch,
  k: Kit,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  h = 1.05,
  mat?: THREE.Material,
): void {
  const m = mat ?? k.dark;
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  const ry = Math.atan2(-dz, dx);
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  p.box(m, len, 0.09, 0.09, cx, h, cz, false, [0, ry, 0]);
  p.box(m, len, 0.06, 0.06, cx, h * 0.5, cz, false, [0, ry, 0]);
  const n = Math.max(2, Math.round(len / 1.6));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    p.cyl(m, 0.05, h, x0 + dx * t, h / 2, z0 + dz * t);
  }
}

/** Flat paving / lawn slab just above the ground. */
export function slab(
  p: Batch,
  mat: THREE.Material,
  w: number,
  d: number,
  x: number,
  z: number,
  y = 0.04,
  t = 0.06,
): void {
  p.box(mat, w, t, d, x, y, z);
}

/** Stylised awning stall (table + sloped cloth + two poles) facing +z. */
export function stall(
  p: Batch,
  k: Kit,
  x: number,
  z: number,
  cloth: THREE.Material,
  w = 2.6,
  goods?: THREE.Material,
): void {
  p.box(k.wood, w, 0.9, 1.1, x, 0.45, z, true);
  if (goods) {
    for (let i = 0; i < 4; i++)
      p.ell(goods, 0.32, 0.22, 0.32, x - w / 2 + 0.4 + (i * (w - 0.8)) / 3, 1.05, z + 0.1);
  }
  for (const sx of [-1, 1]) p.cyl(k.woodDark, 0.06, 2.4, x + sx * (w / 2 - 0.05), 1.2, z - 0.45);
  p.box(cloth, w + 0.4, 0.08, 1.7, x, 2.5, z - 0.1, false, [0.2, 0, 0]);
}

/** Pole + signal head with red/amber/green lamps (glowing). */
export function signal(p: Batch, k: Kit, x: number, z: number, ry = 0): void {
  p.cyl(k.dark, 0.1, 4.2, x, 2.1, z);
  p.box(k.black, 0.5, 1.3, 0.4, x, 4.5, z, false, [0, ry, 0]);
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  const fz = 0.22;
  const px = x + s * fz;
  const pz = z + c * fz;
  p.sph(k.lantern, 0.14, px, 4.9, pz);
  p.sph(k.gold, 0.14, px, 4.5, pz);
  p.sph(k.sigGreen, 0.14, px, 4.1, pz);
}
