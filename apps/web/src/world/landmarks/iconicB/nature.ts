import type * as THREE from 'three';
import type { LandmarkSite } from '../../landmarkTypes';
import type { Builder } from '../builder';
import {
  type Batch,
  type Kit,
  begin,
  bench,
  hash,
  infoOf,
  lamp,
  nameBoard,
  railing,
  shrub,
  slab,
  tree,
} from './kit';

function palm(p: Batch, k: Kit, x: number, z: number, h = 8): void {
  p.cylSolid(k.trunk, 0.28, h, x, h / 2, z);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    p.bar(
      k.greens[i % 2 === 0 ? 0 : 2]!,
      0.1,
      x,
      h,
      z,
      x + Math.sin(a) * 2.4,
      h - 0.9,
      z + Math.cos(a) * 2.4,
    );
    p.ell(k.greens[1]!, 0.5, 0.12, 1.3, x + Math.sin(a) * 1.4, h - 0.35, z + Math.cos(a) * 1.4);
  }
  p.sph(k.trunk, 0.3, x, h - 0.1, z);
}

function elephant(
  p: Batch,
  k: Kit,
  x: number,
  y: number,
  z: number,
  s: number,
  mat: THREE.Material,
): void {
  p.ell(mat, 1.0 * s, 0.85 * s, 1.5 * s, x, y + 1.7 * s, z);
  p.sph(mat, 0.62 * s, x, y + 2.2 * s, z + 1.5 * s);
  p.bar(mat, 0.2 * s, x, y + 2.0 * s, z + 2.0 * s, x, y + 0.9 * s, z + 2.35 * s);
  for (const sx of [-1, 1]) {
    p.ell(mat, 0.1 * s, 0.5 * s, 0.45 * s, x + sx * 0.7 * s, y + 2.35 * s, z + 1.4 * s);
    p.bar(
      k.white,
      0.08 * s,
      x + sx * 0.3 * s,
      y + 1.75 * s,
      z + 1.9 * s,
      x + sx * 0.4 * s,
      y + 1.55 * s,
      z + 2.6 * s,
    );
    for (const sz of [-1, 1])
      p.cyl(mat, 0.26 * s, 1.2 * s, x + sx * 0.6 * s, y + 0.6 * s, z + sz * 0.9 * s);
  }
}

function lion(p: Batch, k: Kit, x: number, y: number, z: number, s: number): void {
  p.ell(k.ochre, 0.55 * s, 0.5 * s, 1.1 * s, x, y + 1.1 * s, z);
  p.sph(k.marigold, 0.62 * s, x, y + 1.6 * s, z + 1.0 * s);
  p.sph(k.ochre, 0.4 * s, x, y + 1.5 * s, z + 1.35 * s);
  p.bar(k.ochre, 0.06 * s, x, y + 1.1 * s, z - 1.0 * s, x, y + 1.6 * s, z - 1.8 * s);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      p.cyl(k.ochre, 0.17 * s, 0.9 * s, x + sx * 0.32 * s, y + 0.45 * s, z + sz * 0.7 * s);
}

function tiger(p: Batch, k: Kit, x: number, y: number, z: number, s: number): void {
  p.ell(k.marigold, 0.5 * s, 0.45 * s, 1.1 * s, x, y + 1.0 * s, z);
  p.sph(k.marigold, 0.4 * s, x, y + 1.35 * s, z + 1.15 * s);
  for (let i = 0; i < 5; i++)
    p.box(
      k.black,
      1.02 * s,
      0.07 * s,
      0.1 * s,
      x,
      y + 1.0 * s + 0.12 * s,
      z - 0.7 * s + i * 0.35 * s,
    );
  p.bar(k.marigold, 0.06 * s, x, y + 1.0 * s, z - 1.0 * s, x, y + 0.5 * s, z - 1.9 * s);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      p.cyl(k.marigold, 0.15 * s, 0.8 * s, x + sx * 0.3 * s, y + 0.4 * s, z + sz * 0.7 * s);
}

/** Riverside promenade with a fountain, a small Ferris wheel, flower beds and a pergola walk. */
export function buildMillennium(k: Kit, s: LandmarkSite): Builder {
  const p = begin(s);
  const info = infoOf(s.id);
  slab(p, k.grass, 88, 48, 0, 0, 0.04);
  // River promenade along the west edge.
  slab(p, k.path, 8, 48, -40, 0, 0.06);
  slab(p, k.path, 30, 48 - 22, 0, 6, 0.06);
  for (let z = -22; z <= 22; z += 8) lamp(p, k, -37, z, 4.8);
  railing(p, k, -44, -23, -44, 23, 1.1, k.steel);
  for (let z = -18; z <= 18; z += 12) bench(p, k, -38.4, z, Math.PI / 2);
  // Fountain with tiered basin and spray ring.
  const fx = -10;
  const fz = 2;
  p.cylSolid(k.stone, 8, 0.6, fx, 0.3, fz);
  p.cyl(k.water, 7.5, 0.62, fx, 0.32, fz);
  p.cylSolid(k.stone, 2.4, 1.6, fx, 0.8, fz);
  p.cyl(k.water, 2.1, 1.65, fx, 0.82, fz);
  p.cyl(k.stone, 0.5, 2.8, fx, 2, fz);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    p.bar(k.white, 0.05, fx, 3.2, fz, fx + Math.sin(a) * 4.2, 0.8, fz + Math.cos(a) * 4.2);
    p.bar(
      k.white,
      0.04,
      fx,
      2.6,
      fz,
      fx + Math.sin(a + 0.26) * 6.2,
      0.7,
      fz + Math.cos(a + 0.26) * 6.2,
    );
    p.sph(k.lampBulb, 0.2, fx + Math.sin(a) * 8.1, 0.7, fz + Math.cos(a) * 8.1);
  }
  p.bar(k.white, 0.09, fx, 3.2, fz, fx, 5.6, fz);
  p.sph(k.white, 0.3, fx, 5.7, fz);
  // Ferris wheel: two rims, spokes, gondolas, rim lights and A-frame legs.
  const wx = 24;
  const wy = 11.2;
  const wz = -6;
  const R = 9;
  for (const dz of [-0.7, 0.7]) {
    p.torus(k.white, R, wx, wy, wz + dz);
    p.torus(k.steel, R * 0.55, wx, wy, wz + dz);
  }
  p.cyl(k.steel, 0.7, 2, wx, wy, wz, [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const rx = wx + Math.sin(a) * R;
    const ry = wy + Math.cos(a) * R;
    for (const dz of [-0.7, 0.7]) p.bar(k.white, 0.06, wx, wy, wz + dz, rx, ry, wz + dz);
    p.bar(k.steel, 0.05, rx, ry, wz - 0.7, rx, ry, wz + 0.7);
    p.box(k.accents[i % 6]!, 1.5, 1.1, 1.3, rx, ry - 1.1, wz);
    p.box(k.win, 1.54, 0.4, 1.34, rx, ry - 0.95, wz);
    p.bar(k.dark, 0.04, rx, ry, wz, rx, ry - 0.55, wz);
  }
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    p.sph(k.lampBulb, 0.16, wx + Math.sin(a) * (R + 0.2), wy + Math.cos(a) * (R + 0.2), wz + 0.8);
  }
  for (const dz of [-1.1, 1.1]) {
    for (const sx of [-1, 1])
      p.bar(k.steel, 0.2, wx + sx * 5.5, 0, wz + dz * 1.4, wx, wy, wz + dz * 0.5);
    p.box(k.concrete, 12, 0.3, 0.8, wx, 0.15, wz + dz * 1.4);
  }
  for (const sx of [-1, 1])
    for (const dz of [-1, 1]) p.collider(0.6, 3, 0.6, wx + sx * 5.5, 1.5, wz + dz * 1.5);
  p.box(k.accents[2]!, 3.2, 2.6, 2.4, wx + 8, 1.3, wz + 9, true); // ticket kiosk
  p.box(k.red, 3.8, 0.3, 3, wx + 8, 2.8, wz + 9);
  // Flower beds in coloured blocks, pergola walk with lights, trees.
  for (let i = 0; i < 12; i++) {
    const bx = -26 + (i % 6) * 5.8;
    const bz = -16 + Math.floor(i / 6) * 5.4;
    if (Math.hypot(bx - fx, bz - fz) < 11) continue;
    p.box(k.stone, 4, 0.3, 3.6, bx, 0.15, bz);
    for (let f = 0; f < 6; f++) {
      p.ell(
        k.accents[(i + f) % 6]!,
        0.55,
        0.4,
        0.55,
        bx - 1.4 + (f % 3) * 1.4,
        0.45,
        bz - 0.8 + Math.floor(f / 3) * 1.6,
      );
    }
  }
  for (let i = 0; i < 5; i++) {
    const z = 17 - i * 0;
    const x = 4 + i * 5;
    for (const sz of [-1, 1]) p.cyl(k.woodDark, 0.12, 3.4, x, 1.7, z + sz * 1.6);
    p.box(k.woodDark, 0.3, 0.3, 3.8, x, 3.5, z);
    p.sph(k.lampBulb, 0.18, x, 3.2, z);
  }
  for (let i = 0; i < 9; i++) tree(p, k, -33 + i * 9.4, i % 2 ? 22 : -22, 1 + hash(i) * 0.3);
  nameBoard(p, k, info, 12, 2.8, -22, 3.3, 21.5, true);
  return p.flush();
}

/** Decorative zoo gate: stone pillars with animal sculptures, an arch lintel, ticket booths, palms. */
export function buildZooGate(k: Kit, s: LandmarkSite): Builder {
  const p = begin(s);
  const info = infoOf(s.id);
  const grey = k.concreteDark;
  // Main pillars with ochre bands and animal sculptures on top.
  for (const sx of [-1, 1]) {
    const x = sx * 7.2;
    p.box(k.stone, 3.4, 9, 3.4, x, 4.5, 0, true);
    p.box(k.sandstone, 3.9, 0.7, 3.9, x, 1.2, 0);
    p.box(k.sandstone, 3.9, 0.7, 3.9, x, 7.4, 0);
    p.box(k.stone, 4.3, 0.6, 4.3, x, 9.3, 0);
  }
  elephant(p, k, -7.2, 9.6, -1, 1.15, grey);
  lion(p, k, 7.2, 9.6, -1.2, 1.3);
  // Arch lintel with a name board above the opening.
  p.box(k.stone, 10.8, 1.3, 2.2, 0, 8.4, 0);
  p.prism(k.stone, 10.8, 2.2, 2.2, 0, 10.0, 0);
  p.box(k.sandstone, 10.8, 0.4, 2.4, 0, 7.6, 0);
  nameBoard(p, k, info, 8.6, 1.8, 0, 8.4, 1.26, false);
  // Open gate leaves swung back, iron bars.
  for (const sx of [-1, 1]) {
    p.box(k.dark, 0.1, 3.6, 3.3, sx * 5.2, 1.9, 1.8);
    for (let i = 0; i < 6; i++) p.cyl(k.dark, 0.04, 3.6, sx * 5.2, 1.9, 0.5 + i * 0.6);
  }
  // Wings: low walls with railings and piers carrying smaller animals.
  for (const sx of [-1, 1]) {
    p.box(k.stone, 14, 1.4, 0.7, sx * 17.5, 0.7, 0, true);
    railing(p, k, sx * 10.8, 0, sx * 24, 0, 2.6, k.dark);
    for (const px of [13.5, 24]) {
      p.box(k.stone, 1.8, 3.6, 1.8, sx * px, 1.8, 0, true);
      p.box(k.sandstone, 2.1, 0.4, 2.1, sx * px, 3.8, 0);
    }
    if (sx > 0) {
      tiger(p, k, 13.5, 4, -0.6, 0.85);
      elephant(p, k, 24, 4, -0.8, 0.5, grey);
    } else {
      lion(p, k, -13.5, 4, -0.6, 0.8);
      tiger(p, k, -24, 4, -0.6, 0.85);
    }
    // Ticket booth.
    p.box(k.cream, 3.6, 3, 2.6, sx * 10.5, 1.5, 6, true);
    p.box(k.win, 2.4, 1, 0.12, sx * 10.5, 1.9, 7.35);
    p.box(k.red, 4.4, 0.3, 3.4, sx * 10.5, 3.2, 6);
    p.box(k.red, 4, 1, 0.1, sx * 10.5, 2.7, 7.42);
  }
  // Walkway, avenue of palms and shade trees beyond the gate.
  slab(p, k.path, 10, 40, 0, 0, 0.05);
  for (let i = 0; i < 4; i++) {
    palm(p, k, -7, 8 + i * 4.2, 7 + (i % 2));
    palm(p, k, 7, 8 + i * 4.2, 7 + ((i + 1) % 2));
  }
  for (let i = 0; i < 4; i++) {
    tree(p, k, -19 + i * 4, -9 - (i % 2) * 4, 1.2);
    tree(p, k, 19 - i * 4, -10 - ((i + 1) % 2) * 4, 1.2);
  }
  for (const sx of [-1, 1]) {
    lamp(p, k, sx * 4, 4, 5);
    shrub(p, k, sx * 16, 6, 1.2);
    bench(p, k, sx * 16, 14, 0);
  }
  return p.flush();
}

/** Huge banyan: wide layered canopy, buttressed trunk, a curtain of prop and aerial roots. */
export function buildBanyan(k: Kit, s: LandmarkSite): Builder {
  const p = begin(s);
  const info = infoOf(s.id);
  const cz = -4;
  p.disc(k.greens[2]!, 33, 33, 0, 0.05, cz);
  p.disc(k.path, 6.5, 6.5, 0, 0.07, cz);
  // Trunk cluster with buttresses.
  p.cylSolid(k.trunk, 3.4, 16, 0, 8, cz);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    p.bar(
      k.trunk,
      1.1,
      Math.sin(a) * 4.2,
      0,
      cz + Math.cos(a) * 4.2,
      Math.sin(a) * 2.2,
      8,
      cz + Math.cos(a) * 2.2,
    );
  }
  // Canopy: overlapping blobs, higher in the middle, wide skirt at the edge.
  const blobs = 26;
  for (let i = 0; i < blobs; i++) {
    const a = hash(i * 3.3) * Math.PI * 2;
    const r = Math.sqrt(hash(i * 7.7 + 1)) * 25;
    const rr = 8 + hash(i + 9) * 6;
    const y = 15 + (1 - r / 25) * 5 + hash(i + 4) * 2;
    p.ell(k.greens[i % 4]!, rr, rr * 0.55, rr, Math.sin(a) * r, y, cz + Math.cos(a) * r);
  }
  p.ell(k.greens[1]!, 16, 6.5, 16, 0, 21, cz);
  p.ell(k.greens[3]!, 11, 5, 11, 2, 24, cz - 1);
  // Prop roots: thick pillars (solid) and many thin ones.
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + hash(i) * 0.4;
    const r = 7 + hash(i + 2) * 17;
    const x = Math.sin(a) * r;
    const z = cz + Math.cos(a) * r;
    p.bar(
      k.trunk,
      0.55 + hash(i + 5) * 0.4,
      x + hash(i + 8) - 0.5,
      15,
      z + hash(i + 11) - 0.5,
      x,
      0,
      z,
    );
    p.collider(1.4, 3, 1.4, x, 1.5, z);
  }
  for (let i = 0; i < 70; i++) {
    const a = hash(i * 1.9 + 100) * Math.PI * 2;
    const r = 5 + hash(i * 2.3 + 17) * 26;
    const x = Math.sin(a) * r;
    const z = cz + Math.cos(a) * r;
    const drop = 6 + hash(i + 33) * 8;
    p.bar(
      k.trunk,
      0.08 + hash(i + 3) * 0.1,
      x,
      14,
      z,
      x + (hash(i + 7) - 0.5) * 0.8,
      Math.max(0, 14 - drop - hash(i) * 6),
      z,
    );
  }
  // Fenced path around the trunk, benches and a marker stone.
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const b = ((i + 0.7) / 16) * Math.PI * 2;
    if (i !== 8)
      railing(
        p,
        k,
        Math.sin(a) * 8,
        cz + Math.cos(a) * 8,
        Math.sin(b) * 8,
        cz + Math.cos(b) * 8,
        0.9,
        k.woodDark,
      );
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    bench(p, k, Math.sin(a) * 15, cz + Math.cos(a) * 15, a + Math.PI / 2);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    tree(p, k, Math.sin(a) * 36, cz + Math.cos(a) * 36, 1.3);
  }
  slab(p, k.path, 6, 36, 0, 22, 0.06);
  lamp(p, k, -5, 28, 4.8);
  lamp(p, k, 5, 28, 4.8);
  nameBoard(p, k, info, 12, 2.8, -12, 3.3, 35, true);
  return p.flush();
}

/** Lakeside park: big lake with swan pedal-boats, a giant lotus and paper-boat sculpture, bamboo gazebos. */
export function buildEcoPark(k: Kit, s: LandmarkSite): Builder {
  const p = begin(s);
  const info = infoOf(s.id);
  slab(p, k.grass, 98, 78, 0, 0, 0.04);
  p.disc(k.path, 41, 25.5, 0, 0.07, -6);
  p.disc(k.waterDeep, 37, 21.5, 0, 0.1, -6);
  p.disc(k.water, 35, 19.5, 0, 0.11, -6);
  p.collider(60, 3, 30, 0, -0.5, -6); // the water itself (walk round it, not through it)
  // Giant lotus sculpture rising from the lake.
  const lx = -12;
  const lz = -4;
  p.cylSolid(k.stone, 4, 1.6, lx, 0.8, lz);
  p.cyl(k.concrete, 0.7, 5, lx, 3.6, lz);
  for (let ring = 0; ring < 2; ring++) {
    const n = 8 + ring * 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ring * 0.3;
      const R = 1.1 + ring * 0.5;
      p.bar(
        ring ? k.accents[0]! : k.white,
        0.9 - ring * 0.2,
        lx + Math.sin(a) * R,
        6.1 + ring * 0.2,
        lz + Math.cos(a) * R,
        lx + Math.sin(a) * (R + 2.6 - ring),
        9.2 + ring * 0.6,
        lz + Math.cos(a) * (R + 2.6 - ring),
      );
    }
  }
  p.sph(k.gold, 1.0, lx, 6.4, lz);
  // Giant paper boat of folded white planes.
  const bx = 18;
  const bz = -10;
  p.cylSolid(k.stone, 3.8, 1, bx, 0.5, bz);
  p.prism(k.white, 8, 4.2, 3, bx, 3.4, bz);
  p.prism(k.white, 4.5, 6.5, 0.9, bx + 1, 6, bz);
  p.box(k.blue, 8.2, 0.3, 3.2, bx, 1.4, bz);
  // Totem rings: three tall pylons with coloured hoops.
  for (let i = 0; i < 3; i++) {
    const x = -34 + i * 2;
    const z = 22 - i * 5;
    p.cylSolid(k.concrete, 0.45, 8 + i, x, 4 + i / 2, z);
    for (let r = 0; r < 4; r++)
      p.torus(k.accents[(r + i) % 6]!, 1.4 - r * 0.2, x, 2 + r * 1.6, z, [Math.PI / 2, 0, 0]);
    p.sph(k.gold, 0.5, x, 8.6 + i, z);
  }
  // Bamboo gazebos around the shore.
  const gazebos: [number, number][] = [
    [-30, 14],
    [30, 14],
    [-36, -26],
    [34, -28],
  ];
  gazebos.forEach(([gx, gz], gi) => {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      p.cylSolid(k.bamboo, 0.14, 3.2, gx + Math.sin(a) * 2.6, 1.6, gz + Math.cos(a) * 2.6);
    }
    p.cone(k.thatch, 3.9, 2.2, gx, 4.2, gz, 12);
    p.cyl(k.bamboo, 2.8, 0.15, gx, 3.2, gz);
    p.cyl(k.concrete, 2.8, 0.2, gx, 0.1, gz);
    p.sph(k.accents[gi % 6]!, 0.25, gx, 5.4, gz);
    bench(p, k, gx, gz + 1.2, 0);
  });
  // Swan pedal boats on the water.
  for (let i = 0; i < 5; i++) {
    const x = -22 + i * 11 + (i % 2) * 2;
    const z = -6 + (i % 3) * 5 - 5;
    if (Math.hypot(x - lx, z - lz) < 6 || Math.hypot(x - bx, z - bz) < 6) continue;
    p.ell(k.white, 0.9, 0.5, 1.3, x, 0.35, z);
    p.bar(k.white, 0.16, x, 0.6, z + 0.9, x, 1.7, z + 1.1);
    p.sph(k.white, 0.28, x, 1.85, z + 1.2);
    p.cone(k.marigold, 0.1, 0.35, x, 1.8, z + 1.55, 4);
  }
  // Lakeside path lamps, benches, trees and flowering shrubs.
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const lxp = Math.sin(a) * 43;
    const lzp = -6 + Math.cos(a) * 27;
    if (Math.abs(lxp) < 48 && lzp > -38 && lzp < 34) lamp(p, k, lxp, lzp, 4.4);
  }
  for (let i = 0; i < 22; i++) {
    const a = hash(i * 2.1) * Math.PI * 2;
    const x = Math.sin(a) * (44 + hash(i) * 3);
    const z = -6 + Math.cos(a) * (28 + hash(i + 5) * 5);
    if (Math.abs(x) < 47 && z > -38 && z < 30) tree(p, k, x, z, 1 + hash(i + 3) * 0.4);
  }
  for (let i = 0; i < 8; i++) shrub(p, k, -26 + i * 7.4, 26, 1.2);
  slab(p, k.path, 6, 14, 0, 32, 0.06);
  nameBoard(p, k, info, 12, 2.8, -10, 3.3, 35.5, true);
  return p.flush();
}

/** Rabindra Sarobar: irregular lake with islands, jetty, ring path, shore trees. */
export function buildSarobar(k: Kit, s: LandmarkSite): Builder {
  const p = begin(s);
  const info = infoOf(s.id);
  slab(p, k.grass, 98, 78, 0, 0, 0.04);
  const lobes: [number, number, number, number][] = [
    [0, -6, 36, 21],
    [-24, 4, 20, 15],
    [24, -14, 22, 13],
  ];
  for (const [x, z, rx, rz] of lobes) p.disc(k.path, rx + 3.6, rz + 3.6, x, 0.07, z);
  for (const [x, z, rx, rz] of lobes) p.disc(k.waterDeep, rx, rz, x, 0.1, z);
  for (const [x, z, rx, rz] of lobes) p.disc(k.water, rx - 1.5, rz - 1.5, x, 0.11, z);
  p.collider(58, 3, 30, 0, -0.5, -6);
  // Islands with trees.
  const islands: [number, number, number][] = [
    [-10, -12, 5.5],
    [14, -4, 4.5],
    [-32, 4, 4],
    [30, -16, 3.5],
  ];
  islands.forEach(([x, z, r], i) => {
    p.ell(k.greens[1]!, r, 0.9, r, x, 0.2, z);
    p.ell(k.sandstone, r + 0.4, 0.3, r + 0.4, x, 0.12, z);
    tree(p, k, x + 0.4, z, 1.3);
    if (i % 2 === 0) tree(p, k, x - r * 0.45, z + r * 0.3, 0.9);
    shrub(p, k, x + r * 0.4, z + r * 0.3, 0.9);
  });
  // Lily pads.
  for (let i = 0; i < 16; i++) {
    const x = -20 + hash(i) * 40;
    const z = -14 + hash(i + 20) * 14;
    p.disc(k.greens[1]!, 0.5 + hash(i + 6) * 0.3, 0.5, x, 0.14, z);
  }
  // Jetty with moored rowing boats.
  p.box(k.wood, 3.4, 0.2, 18, 0, 0.12, 14, true);
  for (let i = 0; i < 7; i++)
    for (const sx of [-1, 1]) p.cyl(k.woodDark, 0.12, 1.1, sx * 1.6, 0.4, 6 + i * 2.6);
  for (let i = 0; i < 4; i++) {
    const sx = i % 2 ? 1 : -1;
    const z = 10 + Math.floor(i / 2) * 5;
    p.ell(k.accents[i]!, 0.8, 0.35, 2.2, sx * 3.3, 0.22, z);
    p.ell(k.woodDark, 0.6, 0.2, 1.8, sx * 3.3, 0.36, z);
    p.bar(k.wood, 0.04, sx * 3.3 - 1, 0.9, z, sx * 3.3 + 1, 0.4, z + 1.5);
  }
  // Shore pavilion with chhatri roof.
  for (const dx of [-1, 1])
    for (const dz of [-1, 1]) p.cylSolid(k.sandstone, 0.3, 3.2, 28 + dx * 2.2, 1.6, 20 + dz * 2.2);
  p.box(k.sandstone, 5.6, 0.4, 5.6, 28, 3.4, 20);
  p.dome(k.ochre, 3, 2.2, 28, 3.6, 20);
  p.sph(k.gold, 0.25, 28, 5.9, 20);
  p.box(k.sandstone, 5.6, 0.25, 5.6, 28, 0.12, 20);
  // Trees round the shore (solid trunks), benches facing the water, path lamps.
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + hash(i) * 0.2;
    const x = Math.sin(a) * (46 + hash(i + 1) * 2);
    const z = -6 + Math.cos(a) * (30 + hash(i + 2) * 4);
    if (Math.abs(x) < 48 && z > -38 && z < 31 && !(Math.abs(x - 28) < 6 && Math.abs(z - 20) < 6))
      tree(p, k, x, z, 1.1 + hash(i + 4) * 0.5);
  }
  for (let i = 0; i < 6; i++) {
    const x = -24 + i * 10;
    bench(p, k, x, 24 - Math.abs(x) * 0.15, 0);
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const x = Math.sin(a) * 42;
    const z = -6 + Math.cos(a) * 26;
    if (z < 30) lamp(p, k, x, z, 4.4);
  }
  slab(p, k.path, 6, 12, 0, 31, 0.06);
  nameBoard(p, k, info, 12, 2.8, -12, 3.3, 35.5, true);
  return p.flush();
}

/** Lake with a wooden jetty, rowing shells and boats, a boat-club shed and racks. */
export function buildDhakuria(k: Kit, s: LandmarkSite): Builder {
  const p = begin(s);
  const info = infoOf(s.id);
  slab(p, k.grass, 58, 42, 0, 0, 0.04);
  p.disc(k.path, 29, 16.6, 0, 0.07, -5);
  p.disc(k.waterDeep, 26, 14, 0, 0.1, -5);
  p.disc(k.water, 24.5, 12.5, 0, 0.11, -5);
  // Water as two solid blocks either side of the jetty channel.
  for (const sx of [-1, 1]) p.collider(19.6, 3, 19, sx * 12.2, -0.5, -6);
  // Jetty running out into the lake.
  p.box(k.wood, 4, 0.22, 24, 0, 0.12, 4);
  for (let i = 0; i < 9; i++) {
    for (const sx of [-1, 1]) p.cyl(k.woodDark, 0.14, 1.4, sx * 1.9, 0.5, -7 + i * 2.7);
  }
  p.box(k.woodDark, 4.4, 0.12, 0.3, 0, 0.3, -7.6);
  // Rowing shells (long, thin) and wider rowing boats moored along the jetty.
  for (let i = 0; i < 6; i++) {
    const sx = i % 2 ? 1 : -1;
    const z = -4 + Math.floor(i / 2) * 5.5;
    const col = k.accents[i % 6]!;
    p.ell(col, 0.34, 0.16, 3.4, sx * 3.5, 0.2, z);
    p.ell(k.white, 0.2, 0.1, 3.0, sx * 3.5, 0.3, z);
    p.bar(k.steel, 0.03, sx * 3.5 - 1.3, 0.45, z - 0.3, sx * 3.5 + 1.3, 0.45, z - 0.3);
    p.bar(k.steel, 0.03, sx * 3.5 - 1.3, 0.45, z + 1, sx * 3.5 + 1.3, 0.45, z + 1);
    p.box(k.dark, 0.3, 0.05, 0.3, sx * 3.5, 0.37, z);
  }
  for (let i = 0; i < 3; i++) {
    const x = -14 + i * 14;
    const z = -14 + (i % 2) * 5;
    p.ell(k.accents[(i + 2) % 6]!, 0.9, 0.38, 2.4, x, 0.25, z);
    p.ell(k.woodDark, 0.7, 0.2, 2, x, 0.4, z);
    p.bar(k.wood, 0.04, x - 1.3, 0.8, z, x + 1.3, 0.3, z + 0.8);
    p.bar(k.wood, 0.04, x - 1.3, 0.8, z - 0.5, x + 1.3, 0.3, z + 0.3);
  }
  // Boat club shed with lit windows, flag poles and boat racks.
  p.box(k.cream, 14, 4.4, 7, -18, 2.2, 14, true);
  p.prism(k.roofRed, 15, 2.2, 7.8, -18, 5.5, 14);
  for (let i = 0; i < 3; i++) p.box(k.win, 1.6, 1.4, 0.12, -22 + i * 4, 2.6, 17.55);
  p.box(k.dark, 2.6, 3, 0.15, -14.6, 1.5, 17.55);
  for (let i = 0; i < 3; i++) {
    p.cyl(k.steel, 0.07, 6, 6 + i * 3, 3, 12);
    p.box(k.accents[(i + 3) % 6]!, 1.4, 0.8, 0.05, 6.8 + i * 3, 5.5, 12);
  }
  for (let i = 0; i < 3; i++) {
    const z = 16;
    const x = 12 + i * 5.5;
    for (const dz of [-0.9, 0.9]) p.box(k.woodDark, 0.2, 0.9, 0.2, x, 0.45, z + dz * 1.4);
    p.ell(k.accents[i]!, 0.4, 0.2, 3, x, 1.05, z + 0.7);
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    tree(p, k, Math.sin(a) * 27, -5 + Math.cos(a) * 17.5, 1.1 + hash(i) * 0.3);
  }
  bench(p, k, -4, 16, 0);
  lamp(p, k, 4, 17, 4.6);
  lamp(p, k, -8, 17, 4.6);
  nameBoard(p, k, info, 11, 2.6, 0, 3.2, 20.5, true);
  return p.flush();
}
