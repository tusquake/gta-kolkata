import * as THREE from 'three';
import type { LandmarkSite } from '../../landmarkTypes';
import { makeBoard, type BoardOptions } from '../boards';
import { Builder, std } from '../builder';
import type { GlowSet } from '../glow';

/** Shared palette for the heritage landmarks (glow materials follow the time of day). */
export interface Mats {
  white: THREE.Material;
  cream: THREE.Material;
  brick: THREE.Material;
  red: THREE.Material;
  terra: THREE.Material;
  orange: THREE.Material;
  sand: THREE.Material;
  grey: THREE.Material;
  dark: THREE.Material;
  lawn: THREE.Material;
  path: THREE.Material;
  leaf: THREE.Material;
  leaf2: THREE.Material;
  trunk: THREE.Material;
  water: THREE.Material;
  gold: THREE.Material;
  lamp: THREE.Material;
  win: THREE.Material;
}

const PI2 = Math.PI / 2;

/**
 * Local-coordinate wrapper over Builder: the landmark is modelled around (0, 0) facing +z and
 * every call is translated to the site centre. y0 arguments are BASE heights (not centres).
 * Solid parts become static colliders; keep them inside the footprint minus a 3 m ring.
 */
export class Local {
  readonly b: Builder;
  readonly m: Mats;

  constructor(
    readonly site: LandmarkSite,
    readonly glow: GlowSet,
  ) {
    this.b = new Builder(site.id);
    this.m = {
      white: std(0xe2ddcd, 0.7),
      cream: std(0xd6c6a0, 0.75),
      brick: std(0xa04632, 0.9),
      red: std(0xb04a3a, 0.85),
      terra: std(0xc9703a, 0.85),
      orange: std(0xe58a2f, 0.75),
      sand: std(0xd9b98a, 0.9),
      grey: std(0x9a9a94, 0.9),
      dark: std(0x2a2f36, 0.5),
      lawn: std(0x4f7a3a, 1),
      path: std(0xcfc4a8, 0.95),
      leaf: std(0x3f7a3a, 1),
      leaf2: std(0x58903f, 1),
      trunk: std(0x5b4030, 1),
      water: std(0x1d4a5e, 0.1, 0.2),
      gold: glow.make(0xffc94a, 0.9, 1.6),
      lamp: glow.make(0xffe2a8, 0.5, 2.4),
      win: glow.make(0xffd9a0, 0.3, 2.0),
    };
  }

  blk(
    mat: THREE.Material,
    w: number,
    h: number,
    d: number,
    x: number,
    y0: number,
    z: number,
    solid = false,
  ) {
    return this.b.box(mat, w, h, d, this.site.x + x, y0 + h / 2, this.site.z + z, solid);
  }

  col(
    mat: THREE.Material,
    rTop: number,
    rBot: number,
    h: number,
    x: number,
    y0: number,
    z: number,
    seg = 16,
    solid = false,
  ) {
    const wx = this.site.x + x;
    const wz = this.site.z + z;
    if (solid) {
      const r = Math.max(rTop, rBot);
      this.b.boxes.push({ x: wx, y: y0 + h / 2, z: wz, hx: r, hy: h / 2, hz: r });
    }
    return this.b.cyl(mat, rTop, rBot, h, wx, y0 + h / 2, wz, seg);
  }

  dome(mat: THREE.Material, r: number, x: number, y0: number, z: number, squash = 1) {
    return this.b.dome(mat, r, this.site.x + x, y0, this.site.z + z, squash);
  }

  ball(mat: THREE.Material, r: number, x: number, y: number, z: number) {
    return this.b.sphere(mat, r, this.site.x + x, y, this.site.z + z);
  }

  /** Square (or rectangular) pyramid with half-extents hw x hd, base at y0. */
  pyramid(mat: THREE.Material, hw: number, h: number, x: number, y0: number, z: number, hd = hw) {
    const m = this.b.cone(mat, hw * Math.SQRT2, h, this.site.x + x, y0 + h / 2, this.site.z + z, 4);
    m.rotation.y = Math.PI / 4;
    m.scale.z = hd / hw;
    return m;
  }

  /** Gabled roof prism: ridge along z, width w across x, length len along z. */
  gable(mat: THREE.Material, w: number, h: number, len: number, x: number, y0: number, z: number) {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(w / 2, 0);
    s.lineTo(0, h);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false });
    geo.translate(0, 0, -len / 2);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(this.site.x + x, y0, this.site.z + z);
    m.castShadow = m.receiveShadow = true;
    this.b.group.add(m);
    return m;
  }

  /** A slanted slab in the x-y plane from (x1, y1) to (x2, y2), extruded along z (for curved roofs). */
  slab(mat: THREE.Material, x1: number, y1: number, x2: number, y2: number, d: number, z: number) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const m = this.b.box(
      mat,
      len,
      0.45,
      d,
      this.site.x + (x1 + x2) / 2,
      (y1 + y2) / 2,
      this.site.z + z,
    );
    m.rotation.z = Math.atan2(y2 - y1, x2 - x1);
    return m;
  }

  /** Straight wall between two local points (any angle); solid walls get a chain of square colliders. */
  wallBetween(
    mat: THREE.Material,
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    h: number,
    t: number,
    y0 = 0,
    solid = true,
  ) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const m = this.b.box(
      mat,
      len,
      h,
      t,
      this.site.x + (x1 + x2) / 2,
      y0 + h / 2,
      this.site.z + (z1 + z2) / 2,
    );
    m.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    if (solid) {
      const n = Math.max(1, Math.ceil(len / (t * 0.8)));
      for (let i = 0; i <= n; i++) {
        const k = i / n;
        this.b.boxes.push({
          x: this.site.x + x1 + (x2 - x1) * k,
          y: y0 + h / 2,
          z: this.site.z + z1 + (z2 - z1) * k,
          hx: t / 2,
          hy: h / 2,
          hz: t / 2,
        });
      }
    }
    return m;
  }

  /** Round-headed opening (dark or lit) on a z-facing (default) or x-facing wall. */
  arch(
    mat: THREE.Material,
    w: number,
    h: number,
    x: number,
    y0: number,
    z: number,
    face: 'z' | 'x' = 'z',
  ) {
    const r = w / 2;
    const rect = Math.max(0.1, h - r);
    if (face === 'z') {
      this.blk(mat, w, rect, 0.3, x, y0, z);
      const c = this.col(mat, r, r, 0.3, x, y0 + rect, z, 14);
      c.rotation.x = PI2;
    } else {
      this.blk(mat, 0.3, rect, w, x, y0, z);
      const c = this.col(mat, r, r, 0.3, x, y0 + rect, z, 14);
      c.rotation.z = PI2;
    }
  }

  /** Row of n columns along x with base and capital, starting at x0. */
  pillars(
    mat: THREE.Material,
    n: number,
    x0: number,
    dx: number,
    z: number,
    y0: number,
    h: number,
    r = 0.5,
    solid = false,
  ) {
    for (let i = 0; i < n; i++) {
      const x = x0 + i * dx;
      this.col(mat, r, r * 1.05, h, x, y0, z, 12, solid);
      this.blk(mat, r * 2.6, 0.35, r * 2.6, x, y0, z);
      this.blk(mat, r * 2.6, 0.4, r * 2.6, x, y0 + h - 0.4, z);
    }
  }

  /** n steps rising toward -z, front edge at z (the step nearest the viewer is the lowest). */
  steps(mat: THREE.Material, w: number, x: number, z: number, n: number, rise = 0.3, run = 0.8) {
    for (let i = 0; i < n; i++) this.blk(mat, w, rise * (i + 1), run, x, 0, z - run / 2 - i * run);
  }

  /** Beehive-profile temple spire (shikhara) with a golden finial. */
  shikhara(mat: THREE.Material, r: number, h: number, x: number, y0: number, z: number, seg = 12) {
    const prof = [1, 0.9, 0.76, 0.58, 0.38, 0.2];
    const step = h / (prof.length - 1);
    for (let i = 0; i < prof.length - 1; i++)
      this.col(mat, r * prof[i + 1]!, r * prof[i]!, step, x, y0 + i * step, z, seg);
    this.col(this.m.gold, 0.08 * r + 0.03, 0.08 * r + 0.03, r * 0.9, x, y0 + h, z, 6);
    this.ball(this.m.gold, r * 0.22 + 0.1, x, y0 + h + r * 0.5, z);
  }

  /** Slender kiosk (chhatri): four posts, a plinth and a small dome with finial. */
  chhatri(mat: THREE.Material, domeMat: THREE.Material, x: number, y0: number, z: number, s = 1) {
    for (const [dx, dz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const)
      this.col(mat, 0.14 * s, 0.14 * s, 1.8 * s, x + dx * 0.9 * s, y0, z + dz * 0.9 * s, 6);
    this.blk(mat, 2.4 * s, 0.25 * s, 2.4 * s, x, y0 + 1.8 * s, z);
    this.dome(domeMat, 1.25 * s, x, y0 + 2.05 * s, z, 0.9);
    this.ball(this.m.gold, 0.14 * s, x, y0 + 3.3 * s, z);
  }

  tree(x: number, z: number, s = 1, alt = false) {
    this.col(this.m.trunk, 0.22 * s, 0.32 * s, 2.6 * s, x, 0, z, 6);
    const l = alt ? this.m.leaf2 : this.m.leaf;
    this.ball(l, 1.7 * s, x, 3.6 * s, z);
    this.ball(l, 1.2 * s, x + 0.9 * s, 4.4 * s, z - 0.4 * s);
  }

  palm(x: number, z: number, s = 1) {
    this.col(this.m.trunk, 0.18 * s, 0.28 * s, 7 * s, x, 0, z, 6);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const f = this.b.cone(
        this.m.leaf2,
        0.5 * s,
        3.4 * s,
        this.site.x + x + Math.sin(a) * 1.4 * s,
        7.1 * s,
        this.site.z + z + Math.cos(a) * 1.4 * s,
        3,
      );
      f.rotation.set(Math.cos(a) * 1.2, 0, -Math.sin(a) * 1.2);
    }
  }

  lampPost(x: number, z: number, h = 3.6) {
    this.col(this.m.dark, 0.08, 0.12, h, x, 0, z, 6);
    this.ball(this.m.lamp, 0.3, x, h + 0.2, z);
  }

  /** Flat ground patch (lawn, paving, water) just above the road level. */
  ground(mat: THREE.Material, w: number, d: number, x: number, z: number, top = 0.1) {
    return this.blk(mat, w, 0.1, d, x, top - 0.1, z);
  }

  /** Name board (Bengali + English) facing +z, centred at (x, y, z). */
  board(
    bn: string,
    en: string,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    opts?: BoardOptions,
  ) {
    const mesh = makeBoard(this.glow, bn, en, w, h, opts);
    mesh.position.set(this.site.x + x, y, this.site.z + z);
    this.b.group.add(mesh);
    return mesh;
  }

  /**
   * Boundary wall (solid) around a (2hw x 2hd) compound with an open gate in the south wall,
   * two lamp-topped piers and, optionally, the name board slung between them.
   */
  compound(
    hw: number,
    hd: number,
    o: {
      mat?: THREE.Material;
      h?: number;
      gate?: number;
      board?: [string, string, BoardOptions?];
      boardH?: number;
    } = {},
  ) {
    const mat = o.mat ?? this.m.white;
    const h = o.h ?? 2.4;
    const g = o.gate ?? 10;
    const t = 0.8;
    this.blk(mat, 2 * hw, h, t, 0, 0, -hd + t / 2, true);
    this.blk(mat, t, h, 2 * hd - 2 * t, -hw + t / 2, 0, 0, true);
    this.blk(mat, t, h, 2 * hd - 2 * t, hw - t / 2, 0, 0, true);
    const seg = hw - g / 2;
    for (const s of [-1, 1]) this.blk(mat, seg, h, t, (s * (hw + g / 2)) / 2, 0, hd - t / 2, true);
    const bh = o.boardH ?? 2.4;
    const ph = o.board ? 3.4 + bh + 0.6 : h + 1.4;
    for (const s of [-1, 1]) {
      this.blk(mat, 1.4, ph, 1.4, s * (g / 2 + 0.7), 0, hd - t / 2);
      this.blk(mat, 1.8, 0.3, 1.8, s * (g / 2 + 0.7), ph, hd - t / 2);
      this.ball(this.m.lamp, 0.4, s * (g / 2 + 0.7), ph + 0.7, hd - t / 2);
    }
    if (o.board)
      this.board(
        o.board[0],
        o.board[1],
        g - 0.4,
        bh,
        0,
        3.4 + bh / 2,
        hd - t / 2 + 0.05,
        o.board[2],
      );
  }
}
