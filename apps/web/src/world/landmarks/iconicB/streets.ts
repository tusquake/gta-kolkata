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
  signal,
  slab,
  tree,
  windowGrid,
} from './kit';

/** Paifang-style gate: red pillars, beams, teal-tiled eaves with upturned tips and a gold plaque. */
function paifang(p: Batch, k: Kit, z: number, halfW: number): void {
  for (const sx of [-1, 1]) {
    p.cylSolid(k.red, 0.5, 7.4, sx * halfW, 3.7, z);
    p.cylSolid(k.red, 0.36, 5.2, sx * (halfW + 2.8), 2.6, z);
    p.box(k.stone, 1.5, 0.6, 1.5, sx * halfW, 0.3, z);
    p.box(k.stone, 1.1, 0.5, 1.1, sx * (halfW + 2.8), 0.25, z);
    p.box(k.red, 3.6, 0.5, 0.5, sx * (halfW + 1.4), 5.4, z);
    p.box(k.gold, 3.4, 0.2, 0.55, sx * (halfW + 1.4), 5.0, z);
  }
  const w = halfW * 2 + 7.6;
  p.box(k.red, halfW * 2, 0.9, 0.7, 0, 7.0, z);
  p.box(k.gold, halfW * 2 - 0.4, 0.3, 0.75, 0, 6.5, z);
  p.box(k.red, halfW * 2 - 1.6, 1.6, 0.5, 0, 8.2, z);
  p.box(k.gold, halfW * 2 - 2.2, 1.0, 0.56, 0, 8.2, z);
  p.box(k.lantern, halfW * 2 - 3, 0.6, 0.6, 0, 8.2, z);
  p.box(k.copper, w, 0.4, 2.8, 0, 9.3, z);
  p.prism(k.copper, 2.8, 1.1, w, 0, 10.05, z, Math.PI / 2);
  for (const sx of [-1, 1]) {
    p.cone(k.gold, 0.35, 1.3, sx * (w / 2 + 0.2), 9.9, z, 4);
    p.sph(k.gold, 0.35, sx * (w / 2 - 0.1), 10.9, z);
  }
  for (const sx of [-1, 1]) p.cone(k.copper, 0.7, 1.2, sx * (halfW + 2.8), 5.9, z, 4);
  p.box(k.copper, 2 * (halfW + 3.4), 0.3, 2, 0, 5.6, z);
  // A gilded serpent-dragon along the ridge.
  for (let i = 0; i < 12; i++) {
    const t0 = (i / 12) * 2 - 1;
    const t1 = ((i + 1) / 12) * 2 - 1;
    p.bar(
      k.gold,
      0.18 - i * 0.008,
      t0 * (w / 2 - 1.5),
      11 + Math.sin(i) * 0.4,
      z,
      t1 * (w / 2 - 1.5),
      11 + Math.sin(i + 1) * 0.4,
      z,
    );
  }
  p.sph(k.gold, 0.4, -(w / 2 - 1.2), 11.3, z);
}

/** Lantern lane with Chinese-style eateries, gates, hanging lanterns and street tables (original names). */
export function buildTangra(k: Kit, s: LandmarkSite): Builder {
  const p = begin(s);
  const info = infoOf(s.id);
  const lane = 5;
  const zs = [-16.5, -9.5, -2.5, 4.5];
  slab(p, k.asphalt, lane * 2, 40, 0, -3, 0.05);
  slab(p, k.path, 62, 16, 0, 15, 0.04);
  for (const sx of [-1, 1]) {
    zs.forEach((z, i) => {
      const bx = sx * (lane + 6.5);
      const h = 8 + (i % 2);
      const body = i % 2 ? k.red : k.brick;
      p.box(body, 13, h, 7, bx, h / 2, z, true);
      p.box(k.gold, 13.4, 0.35, 7.4, bx, 4.1, z);
      // Upswept tiled eaves over each shopfront, with a second roof on top.
      p.box(k.copper, 4, 0.35, 7.6, sx * (lane + 1.6), 4.4, z);
      p.cone(k.gold, 0.35, 1, sx * (lane - 0.1), 4.7, z - 3.9, 4);
      p.cone(k.gold, 0.35, 1, sx * (lane - 0.1), 4.7, z + 3.9, 4);
      p.prism(k.copper, 7.4, 2.4, 13.4, bx, h + 1.2, z, Math.PI / 2);
      // Open eatery front, lit; round moon windows upstairs.
      p.box(k.win, 0.18, 2.6, 5, sx * (lane + 0.1), 1.6, z);
      p.box(k.dark, 0.2, 3.0, 0.4, sx * (lane + 0.1), 1.6, z - 2.8);
      p.box(k.dark, 0.2, 3.0, 0.4, sx * (lane + 0.1), 1.6, z + 2.8);
      p.cyl(i % 2 ? k.win : k.glassDark, 1.1, 0.2, sx * (lane + 0.05), 6.6, z, [0, 0, Math.PI / 2]);
      p.box(k.red, 0.5, 0.18, 6.2, sx * (lane + 0.6), 5.2, z);
      // Hanging lanterns along the eaves (two per bay) and a vertical shop sign.
      for (let l = 0; l < 4; l++) {
        const lz = z - 2.5 + l * 1.7;
        p.bar(k.dark, 0.02, sx * (lane + 0.7), 4.3, lz, sx * (lane + 0.7), 3.8, lz);
        p.ell(k.lantern, 0.34, 0.46, 0.34, sx * (lane + 0.7), 3.45, lz);
        p.box(k.gold, 0.1, 0.12, 0.1, sx * (lane + 0.7), 3.9, lz);
      }
      p.box(k.hoard[i % 2 ? 0 : 2]!, 0.25, 2.4, 0.9, sx * (lane + 0.45), 6.7, z + 3.3);
      p.box(k.black, 0.3, 2.5, 1.0, sx * (lane + 0.4), 6.7, z + 3.3);
      // Street tables with stools and a menu easel.
      for (let t = 0; t < 2; t++) {
        const tx = sx * (lane - 1.3);
        const tz = z - 1.2 + t * 2.4;
        p.cyl(k.red, 0.55, 0.07, tx, 0.78, tz);
        p.cyl(k.dark, 0.07, 0.75, tx, 0.4, tz);
        for (const a of [0.5, 2.5, 4.4])
          p.cyl(k.woodDark, 0.2, 0.45, tx + Math.sin(a) * 0.9, 0.23, tz + Math.cos(a) * 0.9);
      }
      p.box(k.black, 0.08, 1.3, 0.7, sx * (lane - 0.1), 0.65, z + 2.2, false, [0, 0, sx * 0.12]);
    });
    windowGrid(p, k, {
      face: sx > 0 ? 'E' : 'W',
      from: -18,
      to: 6,
      fixed: sx * (lane + 13.06),
      cols: 6,
      y0: 3,
      y1: 6.4,
      rows: 2,
      w: 1.4,
      h: 1.8,
      seed: sx + 4,
    });
  }
  // Lantern strings across the lane.
  for (let i = 0; i < 8; i++) {
    const z = -19 + i * 4.8;
    p.bar(k.dark, 0.025, -lane - 0.4, 7.6, z, lane + 0.4, 7.6, z);
    for (let l = 0; l < 6; l++) {
      const x = -lane + 0.9 + l * ((lane * 2 - 1.8) / 5);
      p.ell(k.lantern, 0.4, 0.52, 0.4, x, 7.1 - Math.sin((l / 5) * Math.PI) * 0.25, z);
    }
  }
  // Two gates and a couple of wok carts with a glow of fire.
  paifang(p, k, 13, lane);
  paifang(p, k, -7, lane);
  for (const [x, z] of [
    [-2.2, 3],
    [2.4, -12],
  ] as const) {
    p.box(k.steel, 1.8, 0.9, 1.0, x, 0.55, z, true);
    p.cyl(k.dark, 0.6, 0.35, x, 1.15, z);
    p.sph(k.fire, 0.25, x, 1.35, z);
    p.cyl(k.dark, 0.08, 2, x + 0.8, 1, z + 0.5);
    p.cone(k.lantern, 1.1, 0.5, x + 0.8, 2.1, z + 0.5, 12);
  }
  for (const [x, z] of [
    [-24, 18],
    [24, 18],
  ] as const) {
    tree(p, k, x, z, 1.1);
    lamp(p, k, x * 0.55, z + 1, 4.6);
  }
  bench(p, k, 16, 18, 0);
  nameBoard(p, k, info, 11, 2.6, -15, 3.3, 20.5, true);
  return p.flush();
}

interface CrossingOpts {
  /** Rotation of the five arms. */
  theta0: number;
  islandR: number;
  monument: 'obelisk' | 'fins';
  seed: number;
  skywalk?: boolean;
}

/** Five-point crossing: arms, circular island, monument, signals, hoardings, shops and clutter. */
function crossing(p: Batch, k: Kit, s: LandmarkSite, o: CrossingOpts): void {
  const info = infoOf(s.id);
  const cz = -2;
  const arms = [0, 1, 2, 3, 4].map((i) => o.theta0 + (i * Math.PI * 2) / 5);
  slab(p, k.concrete, 49, s.d - 1, 0, 0, 0.03);
  // Paved roadway: arms and a central disc, markings and zebra crossings.
  p.disc(k.asphalt, 15.5, 15.5, 0, 0.06, cz);
  for (const a of arms) {
    const L = s.d / 2 - 2.5;
    const dx = Math.sin(a);
    const dz = Math.cos(a);
    p.box(k.asphalt, 9.4, 0.06, L, dx * (L / 2), 0.06, cz + dz * (L / 2), false, [0, a, 0]);
    for (let i = 0; i < 8; i++) {
      const r = 17 + i * 1.6;
      if (r > L - 1.2) break;
      p.box(k.marking, 0.18, 0.02, 0.9, dx * r, 0.1, cz + dz * r, false, [0, a, 0]);
    }
    for (let i = 0; i < 7; i++) {
      const lat = -3.6 + i * 1.2;
      const r = 14.5;
      p.box(k.marking, 0.6, 0.02, 2.2, dx * r + dz * lat, 0.1, cz + dz * r - dx * lat, false, [
        0,
        a,
        0,
      ]);
    }
    p.box(k.marking, 9, 0.02, 0.3, dx * 12.6, 0.1, cz + dz * 12.6, false, [
      0,
      a + Math.PI / 2 - Math.PI / 2,
      0,
    ]);
  }
  // Circular island with a kerb, lawn, flower ring and monument.
  p.cylSolid(k.stone, o.islandR, 0.5, 0, 0.25, cz);
  p.cyl(k.grass, o.islandR - 0.4, 0.52, 0, 0.26, cz);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    p.ell(
      k.accents[i % 6]!,
      0.4,
      0.3,
      0.4,
      Math.sin(a) * (o.islandR - 1),
      0.7,
      cz + Math.cos(a) * (o.islandR - 1),
    );
  }
  if (o.monument === 'obelisk') {
    p.box(k.stone, 3.4, 0.7, 3.4, 0, 0.85, cz, true);
    p.box(k.cream, 2.6, 0.7, 2.6, 0, 1.55, cz);
    p.box(k.stone, 1.5, 7, 1.5, 0, 5.4, cz);
    p.pyramid(k.stone, 1.5, 1.6, 0, 9.7, cz);
    p.torus(k.gold, 1.6, 0, 6.6, cz, [Math.PI / 2, 0, 0]);
    p.sph(k.gold, 0.28, 0, 10.7, cz);
  } else {
    p.cylSolid(k.cream, 1.6, 1.2, 0, 1.1, cz);
    p.cyl(k.stone, 0.7, 7.4, 0, 4.8, cz);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + o.theta0;
      p.bar(k.gold, 0.2, 0, 8.3, cz, Math.sin(a) * 2.6, 9.9, cz + Math.cos(a) * 2.6);
      p.sph(k.lampBulb, 0.3, Math.sin(a) * 2.6, 10, cz + Math.cos(a) * 2.6);
    }
    p.torus(k.gold, 1.7, 0, 5.6, cz, [Math.PI / 2, 0, 0]);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.78;
    lamp(p, k, Math.sin(a) * (o.islandR - 1.3), cz + Math.cos(a) * (o.islandR - 1.3), 4.4);
  }
  // Signal poles at each arm entry, guard rails, bollards and wires between poles.
  const poleTops: [number, number][] = [];
  for (const a of arms) {
    const dx = Math.sin(a);
    const dz = Math.cos(a);
    const px = dx * 12.2 + dz * 5.2;
    const pz = cz + dz * 12.2 - dx * 5.2;
    signal(p, k, px, pz, a + Math.PI);
    poleTops.push([px, pz]);
    for (let i = 0; i < 4; i++) {
      const bx = dx * (16 + i * 2.6) + dz * 5.0;
      const bz = cz + dz * (16 + i * 2.6) - dx * 5.0;
      p.cyl(k.black, 0.1, 0.9, bx, 0.45, bz);
      p.cyl(k.white, 0.11, 0.2, bx, 0.7, bz);
    }
    railing(
      p,
      k,
      dx * 13 - dz * 5.4,
      cz + dz * 13 + dx * 5.4,
      dx * 18 - dz * 5.4,
      cz + dz * 18 + dx * 5.4,
      1.0,
      k.red,
    );
    // Reflective chevron barrier at the end of the island.
    p.box(k.red, 1.4, 0.8, 0.12, dx * (o.islandR + 1.4), 0.5, cz + dz * (o.islandR + 1.4), false, [
      0,
      a,
      0,
    ]);
  }
  for (let i = 0; i < poleTops.length; i++) {
    const [x0, z0] = poleTops[i]!;
    const [x1, z1] = poleTops[(i + 1) % poleTops.length]!;
    p.bar(k.black, 0.02, x0, 5.3, z0, x1, 5.0, z1);
  }
  // Shops in the wedges between arms, each with lit windows, awning and a roof hoarding.
  arms.forEach((a, i) => {
    const m = a + Math.PI / 5;
    const r = s.d / 2 - 6;
    const bx = Math.sin(m) * r;
    const bz = cz + Math.cos(m) * r;
    const h = 9 + Math.floor(hash(i + o.seed) * 4);
    const wall = [k.cream, k.ochre, k.redBrown, k.stone, k.sandstone][(i + o.seed) % 5]!;
    p.box(wall, 8, h, 8, bx, h / 2, bz, true);
    p.box(k.concrete, 8.6, 0.5, 8.6, bx, h + 0.25, bz);
    const dxc = -bx;
    const dzc = cz - bz;
    const face = Math.abs(dxc) > Math.abs(dzc) ? (dxc < 0 ? 'E' : 'W') : dzc < 0 ? 'S' : 'N';
    const sgn = face === 'E' || face === 'S' ? 1 : -1;
    const alongX = face === 'S' || face === 'N';
    const fixed = (alongX ? bz : bx) + sgn * 4.06;
    const centre = alongX ? bx : bz;
    windowGrid(p, k, {
      face,
      from: centre - 2.4,
      to: centre + 2.4,
      fixed,
      cols: 3,
      y0: 4.8,
      y1: h - 2,
      rows: Math.max(2, Math.floor((h - 5) / 2.4)),
      w: 1.3,
      h: 1.5,
      frame: k.concrete,
      seed: i + o.seed,
    });
    // Ground-floor shopfront and awning.
    const cloth = k.accents[(i + o.seed) % 6]!;
    if (alongX) {
      p.box(k.win, 6, 2.6, 0.15, bx, 1.5, bz + sgn * 4.08);
      p.box(cloth, 7, 0.1, 1.6, bx, 3.1, bz + sgn * 4.7, false, [sgn * 0.3, 0, 0]);
    } else {
      p.box(k.win, 0.15, 2.6, 6, bx + sgn * 4.08, 1.5, bz);
      p.box(cloth, 1.6, 0.1, 7, bx + sgn * 4.7, 3.1, bz, false, [0, 0, -sgn * 0.3]);
    }
    // Roof hoarding facing the island.
    const hy = h + 3.3;
    const hm = k.hoard[(i + o.seed) % 6]!;
    if (alongX) {
      for (const dx of [-3, 3]) p.cyl(k.steel, 0.1, 3, bx + dx, h + 1.5, bz + sgn * 3.6);
      p.box(k.black, 8.4, 3.4, 0.2, bx, hy, bz + sgn * 3.6);
      p.box(hm, 8, 3, 0.24, bx, hy, bz + sgn * 3.62);
      p.box(k.white, 2.2, 0.6, 0.28, bx - 2, hy + 0.5, bz + sgn * 3.64);
      p.box(k.white, 3.6, 0.3, 0.28, bx + 1.5, hy - 0.6, bz + sgn * 3.64);
    } else {
      for (const dz of [-3, 3]) p.cyl(k.steel, 0.1, 3, bx + sgn * 3.6, h + 1.5, bz + dz);
      p.box(k.black, 0.2, 3.4, 8.4, bx + sgn * 3.6, hy, bz);
      p.box(hm, 0.24, 3, 8, bx + sgn * 3.62, hy, bz);
      p.box(k.white, 0.28, 0.6, 2.2, bx + sgn * 3.64, hy + 0.5, bz - 2);
      p.box(k.white, 0.28, 0.3, 3.6, bx + sgn * 3.64, hy - 0.6, bz + 1.5);
    }
  });
  // Street clutter: bus shelter, newsstand, flower sellers' crates, hanging wires, skywalk.
  const sz = s.d / 2;
  p.box(k.steel, 4, 0.15, 1.6, 13, 2.5, sz - 3);
  for (const dx of [-1.8, 1.8]) p.cyl(k.steel, 0.07, 2.5, 13 + dx, 1.25, sz - 3.7);
  p.box(k.glassLit, 3.8, 1.6, 0.1, 13, 1.4, sz - 3.8);
  bench(p, k, 13, sz - 3.2, 0);
  p.box(k.accents[1]!, 2, 2.2, 1.6, -20, 1.1, sz - 4, true);
  p.box(k.red, 2.4, 0.2, 2, -20, 2.3, sz - 4);
  for (let i = 0; i < 5; i++) p.box(k.accents[i % 6]!, 0.5, 0.3, 0.4, -21 + i * 0.5, 0.2, sz - 5.2);
  tree(p, k, 22.5, sz - 9, 1);
  tree(p, k, -22.5, sz - 11, 1);
  if (o.skywalk) {
    const a = arms[1]!;
    const dx = Math.sin(a);
    const dz = Math.cos(a);
    const mx = dx * 12;
    const mz = cz + dz * 12;
    for (const lat of [-6, 6]) p.cylSolid(k.concrete, 0.45, 5.4, mx + dz * lat, 2.7, mz - dx * lat);
    p.box(k.concreteDark, 0.3, 0.3, 0.3, mx, 0.15, mz);
    p.box(k.concrete, 14, 0.4, 2.2, mx, 5.5, mz, false, [0, a + Math.PI / 2, 0]);
    p.box(k.glassLit, 13.6, 1.1, 0.12, mx - dx * 1.0, 6.2, mz - dz * 1.0, false, [
      0,
      a + Math.PI / 2,
      0,
    ]);
  }
  nameBoard(p, k, info, 10, 2.4, -11, 3.1, sz - 1, true);
}

export function buildGariahat(k: Kit, s: LandmarkSite): Builder {
  const p = begin(s);
  crossing(p, k, s, { theta0: 0.2, islandR: 5.2, monument: 'obelisk', seed: 1, skywalk: true });
  return p.flush();
}

export function buildShyambazar(k: Kit, s: LandmarkSite): Builder {
  const p = begin(s);
  crossing(p, k, s, { theta0: 0.55, islandR: 6.4, monument: 'fins', seed: 3 });
  return p.flush();
}
