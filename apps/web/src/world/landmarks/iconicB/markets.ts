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
  stall,
  tree,
  windowGrid,
} from './kit';

/** Rotates a local (x, z) offset by ry about y and adds the origin. */
const rot = (ox: number, oz: number, ry: number, lx: number, lz: number): [number, number] => [
  ox + lx * Math.cos(ry) + lz * Math.sin(ry),
  oz - lx * Math.sin(ry) + lz * Math.cos(ry),
];

/** String of marigold garland between two points (sagging polyline of thick orange bars). */
function garland(
  p: Batch,
  k: Kit,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  seed: number,
): void {
  const n = 5;
  let px = x0;
  let py = y0;
  let pz = z0;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const sag = Math.sin(t * Math.PI) * 0.45;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t - sag;
    const z = z0 + (z1 - z0) * t;
    p.bar(hash(seed + i) > 0.5 ? k.marigold : k.marigoldY, 0.1, px, py, pz, x, y, z);
    px = x;
    py = y;
    pz = z;
  }
}

/** Riverside flower market: ghat steps, marigold stalls, garlands, old brick warehouses. */
export function buildMullickGhat(k: Kit, s: LandmarkSite): Builder {
  const p = begin(s);
  const info = infoOf(s.id);
  // River-side ghat: a raised landing with a flight of steps up on each side (solid, walkable).
  p.box(k.sandstone, 6, 0.51, 30, -14, 0.255, 0, true);
  for (let i = 0; i < 3; i++) {
    const hh = 0.17 * (i + 1);
    p.box(k.sandstone, 0.6, hh, 30, -17.3 - (2 - i) * 0.6, hh / 2, 0, true);
    p.box(k.sandstone, 0.6, hh, 30, -10.7 + (2 - i) * 0.6, hh / 2, 0, true);
  }
  // Chhatri-style pavilions on the landing.
  for (const z of [-9, 9]) {
    for (const dx of [-1, 1])
      for (const dz of [-1, 1])
        p.cylSolid(k.sandstone, 0.3, 3.4, -14 + dx * 1.7, 2.2, z + dz * 1.7);
    p.box(k.sandstone, 4.6, 0.4, 4.6, -14, 4.1, z);
    p.dome(k.ochre, 2.3, 1.8, -14, 4.3, z);
    p.sph(k.gold, 0.2, -14, 6.3, z);
  }
  // Brick warehouses at the back.
  for (let i = 0; i < 3; i++) {
    const x = -4 + i * 11.5;
    p.box(i === 1 ? k.cream : k.brick, 11.6, 8.5 + i, 7, x, (8.5 + i) / 2, -20, true);
    p.box(k.stone, 12.2, 0.5, 7.6, x, 8.7 + i, -20);
    windowGrid(p, k, {
      face: 'S',
      from: x - 3.5,
      to: x + 3.5,
      fixed: -16.44,
      cols: 3,
      y0: 6.2,
      y1: 6.2,
      rows: 1,
      w: 1.4,
      h: 2,
      frame: k.stone,
      seed: i * 3,
      arched: true,
    });
    p.box(k.dark, 3.2, 3.6, 0.2, x, 1.9, -16.44);
    p.box(k.wood, 12, 0.2, 2, x, 4.6, -15.5, false, [0.15, 0, 0]);
  }
  // Stalls in three rows, heaped with marigolds; hanging garlands.
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 5; i++) {
      const x = -6 + i * 6.2;
      const z = -10.5 + row * 6.5;
      const cloth = k.accents[(i + row * 2) % k.accents.length]!;
      stall(p, k, x, z, cloth, 3, (i + row) % 2 ? k.marigold : k.marigoldY);
      for (let g = 0; g < 7; g++) {
        const gx = x - 1.2 + g * 0.4;
        p.bar(
          hash(g + i * 7 + row * 3) > 0.45 ? k.marigold : k.marigoldY,
          0.07,
          gx,
          2.45,
          z + 0.7,
          gx,
          1.5 - (g % 3) * 0.15,
          z + 0.72,
        );
      }
    }
  }
  for (let i = 0; i < 10; i++) {
    const x = -8 + hash(i) * 30;
    const z = 4 + hash(i + 40) * 10;
    p.ell(i % 2 ? k.marigold : k.marigoldY, 1.1, 0.55, 1.1, x, 0.5, z);
    p.cyl(k.bamboo, 1.0, 0.45, x, 0.22, z);
  }
  // Poles with long garlands strung between them across the market.
  const poles = [-9, 3, 15, 27];
  for (const x of poles)
    for (const z of [-13, -1, 8]) p.cyl(k.woodDark, 0.09, 3.6, x - 1, 1.8, z - 1.6);
  for (let i = 0; i < poles.length - 1; i++) {
    for (const z of [-14.6, -2.6, 6.4])
      garland(p, k, poles[i]! - 1, 3.5, z, poles[i + 1]! - 1, 3.5, z, i + z);
  }
  slab(p, k.path, 54, 16, 2, 15, 0.04);
  tree(p, k, 22, 20, 1.2);
  tree(p, k, -4, 21, 1);
  lamp(p, k, 8, 18, 5);
  bench(p, k, 16, 19, 0);
  nameBoard(p, k, info, 12, 2.8, 0, 3.3, 21.5, true);
  return p.flush();
}

/** Standing idol in three stages of making, built around (x, z) facing local +z rotated by ry. */
function idol(p: Batch, k: Kit, x: number, z: number, ry: number, kind: 0 | 1 | 2): void {
  const at = (lx: number, ly: number, lz: number): [number, number, number] => {
    const [wx, wz] = rot(x, z, ry, lx, lz);
    return [wx, ly, wz];
  };
  const R: [number, number, number] = [0, ry, 0];
  if (kind === 0) {
    // Bamboo frame wrapped in straw: unfinished figure.
    for (const sx of [-1, 1]) {
      const [x0, , z0] = at(sx * 0.55, 0, 0.3);
      const [x1, , z1] = at(sx * 0.3, 3, 0);
      p.bar(k.bamboo, 0.07, x0, 0, z0, x1, 3, z1);
      const [bx, , bz] = at(sx * 0.5, 0, -0.35);
      p.bar(k.bamboo, 0.07, bx, 0, bz, x1, 3, z1);
    }
    const [cx, cy, cz] = at(0, 1.3, 0);
    p.cyl(k.straw, 0.55, 1.7, cx, cy, cz);
    const [hx, hy, hz] = at(0, 2.75, 0);
    p.sph(k.straw, 0.38, hx, hy, hz);
    for (let a = 0; a < 4; a++) {
      const sx = a % 2 ? 1 : -1;
      const [ax, , az] = at(0, 0, 0);
      const [bx, , bz] = at(sx * (1.1 + (a >> 1) * 0.3), 0, 0.05);
      p.bar(k.bamboo, 0.05, ax, 2.2, az, bx, 2.7 + (a >> 1) * 0.3, bz);
    }
    for (const y of [0.7, 1.6, 2.4]) {
      const [bx, , bz] = at(0, 0, 0);
      p.box(k.bamboo, 1.5, 0.06, 0.06, bx, y, bz, false, R);
    }
  } else if (kind === 1) {
    // Half-finished clay figure on a plinth with a clay lion beside it.
    const [px, , pz] = at(0, 0, 0);
    p.box(k.clayDry, 2.4, 0.4, 1.6, px, 0.2, pz, false, R);
    p.cyl(k.clay, 0.62, 1.7, px, 1.25, pz);
    const [hx, hy, hz] = at(0, 2.45, 0);
    p.sph(k.clayDry, 0.4, hx, hy, hz);
    for (let a = 0; a < 6; a++) {
      const sx = a % 2 ? 1 : -1;
      const [bx, , bz] = at(sx * (0.9 + (a >> 1) * 0.25), 0, 0.05);
      p.bar(k.clay, 0.08, px, 1.9, pz, bx, 2.2 + (a >> 1) * 0.35, bz);
    }
    const [lx, , lz] = at(1.5, 0, 0.1);
    p.ell(k.clayDry, 0.55, 0.45, 0.85, lx, 0.85, lz);
    const [lhx, , lhz] = at(1.5, 0, 0.8);
    p.sph(k.clay, 0.36, lhx, 1.1, lhz);
  } else {
    // Painted idol: gold pedestal, red sari, ten arms, crown, lit halo, lion and a gilded arch.
    const [px, , pz] = at(0, 0, 0);
    p.box(k.gold, 2.6, 0.5, 1.7, px, 0.25, pz, false, R);
    p.cyl(k.sari, 0.7, 1.8, px, 1.4, pz);
    p.cyl(k.red, 0.5, 0.9, px, 2.7, pz);
    const [hx, hy, hz] = at(0, 3.35, 0);
    p.sph(k.skin, 0.38, hx, hy, hz);
    p.cone(k.gold, 0.34, 0.6, hx, hy + 0.58, hz, 6);
    for (let a = 0; a < 10; a++) {
      const f = a / 9 - 0.5;
      const [bx, , bz] = at(f * 3.0, 0, 0.1);
      p.bar(k.skin, 0.06, px, 2.9, pz, bx, 3.0 + Math.cos(f * 2.6) * 0.45, bz);
      p.sph(k.gold, 0.1, bx, 3.0 + Math.cos(f * 2.6) * 0.45, bz);
    }
    const [bx, , bz] = at(0, 0, -0.9);
    p.cyl(k.gold, 1.8, 0.1, bx, 3.1, bz, [Math.PI / 2, ry, 0]);
    p.box(k.red, 3.8, 3.6, 0.12, bx, 1.8, bz, false, R);
    const [ax, , az] = at(0, 0, -0.78);
    p.torus(k.gold, 1.2, ax, 3.4, az, [0, ry, 0]);
    const [lx, , lz] = at(-1.6, 0, 0.1);
    p.ell(k.ochre, 0.55, 0.5, 0.9, lx, 0.95, lz);
    const [lhx, , lhz] = at(-1.6, 0, 0.8);
    p.sph(k.marigold, 0.4, lhx, 1.3, lhz);
  }
}

/** Lane of idol-makers' workshops: thatched sheds, straw frames, clay stages, painted Durgas. */
export function buildKumartuli(k: Kit, s: LandmarkSite): Builder {
  const p = begin(s);
  const info = infoOf(s.id);
  const lane = 5;
  const shedDepth = 18;
  const bayW = 7.2;
  const zs = [-17, -9.8, -2.6, 4.6, 11.8];
  const kinds: (0 | 1 | 2)[][] = [
    [0, 1, 2, 1, 2],
    [2, 1, 0, 2, 1],
  ];
  p.box(k.clayDry, 62, 0.05, 44, 0, 0.03, -1); // dusty ground
  slab(p, k.path, lane * 2, 44, 0, -2, 0.06);
  [-1, 1].forEach((sx, side) => {
    const cx = sx * (lane + 1 + shedDepth / 2);
    // Roof: thatched gable running across the bays, with open fronts onto the lane.
    for (const z of zs) {
      p.prism(k.thatch, bayW + 0.8, 3.4, shedDepth + 1, cx, 3.6 + 1.7, z, Math.PI / 2);
    }
    p.box(
      k.thatch,
      shedDepth + 1,
      0.3,
      zs[4]! - zs[0]! + bayW + 0.6,
      cx,
      3.5,
      (zs[0]! + zs[4]!) / 2,
    );
    // Back wall and dividing walls (solid).
    p.box(
      k.woodDark,
      0.4,
      3.4,
      zs[4]! - zs[0]! + bayW,
      sx * (lane + 1 + shedDepth),
      1.7,
      (zs[0]! + zs[4]!) / 2,
      true,
    );
    for (let i = 0; i <= zs.length; i++) {
      const zb = i === 0 ? zs[0]! - bayW / 2 : zs[i - 1]! + bayW / 2;
      p.box(k.woodDark, shedDepth, 3.4, 0.3, cx, 1.7, zb, true);
    }
    // Front posts and a bamboo rail.
    for (let i = 0; i <= zs.length; i++) {
      const zb = i === 0 ? zs[0]! - bayW / 2 : zs[i - 1]! + bayW / 2;
      p.cyl(k.bamboo, 0.12, 3.6, sx * (lane + 1), 1.8, zb);
    }
    zs.forEach((z, i) => {
      const kind = kinds[side]![i]!;
      const face = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
      // Main idol close to the lane, plus a second small stage deeper in the shed.
      idol(p, k, sx * (lane + 4), z, face, kind);
      idol(p, k, sx * (lane + 11), z + (i % 2 ? 1.5 : -1.5), face, ((kind + 1) % 3) as 0 | 1 | 2);
      // Rack of clay heads and bundles of straw against the back wall.
      p.box(k.wood, 0.6, 0.12, 4.4, sx * (lane + shedDepth - 0.4), 1.6, z);
      for (let h = 0; h < 5; h++)
        p.sph(k.clayDry, 0.28, sx * (lane + shedDepth - 0.4), 1.95, z - 1.7 + h * 0.85);
      for (let b = 0; b < 3; b++)
        p.cyl(
          k.straw,
          0.32,
          3.4,
          sx * (lane + shedDepth - 1.4),
          0.4 + b * 0.5,
          z - 2 + b * 0.9,
          [0, 0, 0],
        );
      // Bamboo scaffold at the opening.
      p.box(k.bamboo, 0.08, 2.8, 0.08, sx * (lane + 1.6), 1.4, z + 2.4);
      p.box(k.bamboo, 0.08, 2.8, 0.08, sx * (lane + 1.6), 1.4, z - 2.4);
      p.box(k.bamboo, 0.06, 0.06, 4.8, sx * (lane + 1.6), 2.4, z);
      p.box(k.bamboo, 0.06, 0.06, 4.8, sx * (lane + 1.6), 1.2, z);
    });
    // Clay pots and blue drums of water by the lane.
    for (let i = 0; i < 6; i++) {
      p.cyl(i % 2 ? k.clay : k.blue, 0.38, 0.9, sx * (lane + 0.2), 0.45, zs[0]! + i * 5.2 + 3.3);
    }
  });
  // String lights across the lane.
  for (const z of [-14, -6, 2, 10]) {
    p.bar(k.dark, 0.03, -lane - 0.5, 3.6, z, lane + 0.5, 3.6, z);
    for (let i = 0; i < 6; i++) p.sph(k.lampBulb, 0.14, -lane + 0.8 + i * 1.7, 3.4, z);
  }
  tree(p, k, -26, 20, 1.1);
  tree(p, k, 26, 20, 1.1);
  lamp(p, k, -7, 18, 5);
  lamp(p, k, 7, 18, 5);
  shrub(p, k, 12, 20, 1);
  nameBoard(p, k, info, 11, 2.6, 0, 3.4, 19.5, true);
  return p.flush();
}

/** Red-brick Gothic market hall with arcade of stalls, clock tower and corner turrets. */
export function buildHogg(k: Kit, s: LandmarkSite): Builder {
  const p = begin(s);
  const info = infoOf(s.id);
  const zc = -6;
  const front = 3;
  const h = 9;
  p.box(k.stone, 62, 0.3, 20, 0, 0.15, zc);
  p.box(k.brick, 60, h, 18, 0, h / 2, zc, true);
  p.prism(k.roofRed, 19, 4.5, 60, 0, h + 2.25, zc, Math.PI / 2);
  for (const y of [3.2, 7]) p.box(k.stone, 60.6, 0.35, 18.6, 0, y, zc);
  p.box(k.stone, 61, 0.7, 19, 0, h + 0.35, zc);
  // Arcade of pointed arches along the front: pillars, lit shopfronts behind, awnings.
  for (let i = 0; i <= 20; i++) {
    const x = -28 + i * 2.8;
    p.box(k.stone, 0.8, 4.4, 0.8, x, 2.2, front + 2.4, i % 5 === 0);
    p.prism(k.stone, 2.8, 1.5, 0.8, x - 1.4, 4.4 + 0.75, front + 2.4);
  }
  p.box(k.stone, 59, 0.5, 3.2, 0, 4.7, front + 1.4);
  for (let i = 0; i < 20; i++) {
    const x = -26.6 + i * 2.8;
    p.box(i % 3 === 0 ? k.dark : k.win, 2, 3, 0.2, x, 1.6, front + 0.12);
    p.box(k.accents[i % 6]!, 2.4, 0.15, 1.2, x, 3.3, front + 0.7, false, [0.35, 0, 0]);
  }
  windowGrid(p, k, {
    face: 'S',
    from: -26,
    to: 26,
    fixed: front + 0.06,
    cols: 14,
    y0: 6,
    y1: 6,
    rows: 1,
    w: 1.3,
    h: 1.8,
    frame: k.stone,
    arched: true,
    seed: 6,
  });
  // Clock tower.
  p.box(k.brick, 8.4, 12, 8.4, 0, h + 6, zc + 1, true);
  p.box(k.stone, 9, 0.5, 9, 0, h + 12.2, zc + 1);
  p.box(k.brick, 7, 4.2, 7, 0, h + 14.3, zc + 1);
  for (const [dx, dz, r] of [
    [0, 3.55, [Math.PI / 2, 0, 0]],
    [0, -3.55, [Math.PI / 2, 0, 0]],
    [3.55, 0, [0, 0, Math.PI / 2]],
    [-3.55, 0, [0, 0, Math.PI / 2]],
  ] as const) {
    p.cyl(k.glassLit, 1.7, 0.2, dx, h + 14.3, zc + 1 + dz, r);
  }
  p.box(k.black, 0.12, 1.2, 0.12, 0, h + 14.8, zc + 1 + 3.65);
  p.box(k.black, 0.8, 0.1, 0.12, 0.3, h + 14.3, zc + 1 + 3.65);
  p.pyramid(k.slate, 8, 8, 0, h + 20.4, zc + 1);
  p.cyl(k.gold, 0.07, 3, 0, h + 26, zc + 1);
  // Corner turrets with spire caps, and a gabled centre over the arcade.
  for (const sx of [-1, 1]) {
    p.cyl(k.brick, 1.5, h + 5, sx * 29.4, (h + 5) / 2, front - 0.4);
    p.cone(k.slate, 2, 4, sx * 29.4, h + 7, front - 0.4, 12);
  }
  p.prism(k.stone, 14, 3.4, 1.2, 0, h + 1.7, front + 0.1);
  // Plaza stalls and lamps.
  for (let i = 0; i < 6; i++)
    stall(p, k, -22 + i * 8.8, 11, k.accents[i % 6]!, 3.2, k.accents[(i + 2) % 6]);
  lamp(p, k, -4, 8.5, 5);
  lamp(p, k, 4, 8.5, 5);
  nameBoard(p, k, info, 12, 2.6, 0, 3.2, 14.6, true);
  return p.flush();
}

/** College Street Coffee House: tall arched windows, a sign, outdoor tables and book stalls. */
export function buildCoffeeHouse(k: Kit, s: LandmarkSite): Builder {
  const p = begin(s);
  const info = infoOf(s.id);
  const zc = -10;
  const w = 30;
  const d = 22;
  const front = zc + d / 2;
  const h = 15;
  const warm = k.ochre;
  p.box(k.cream, w + 1, 0.4, d + 1, 0, 0.2, zc);
  p.box(warm, w, h, d, 0, h / 2, zc, true);
  for (const y of [7.4, 13.6]) p.box(k.cream, w + 0.6, 0.45, d + 0.6, 0, y, zc);
  p.box(k.cream, w + 1.4, 0.9, d + 1.4, 0, h + 0.45, zc);
  p.box(k.cream, w + 0.4, 0.8, 0.4, 0, h + 1.3, front + 0.4);
  // Big arched windows (ground floor), arched upper floors, lit.
  windowGrid(p, k, {
    face: 'S',
    from: -9,
    to: 9,
    fixed: front + 0.06,
    cols: 3,
    y0: 3.2,
    y1: 3.2,
    rows: 1,
    w: 4.4,
    h: 4,
    frame: k.cream,
    arched: true,
    seed: 1,
  });
  windowGrid(p, k, {
    face: 'S',
    from: -11,
    to: 11,
    fixed: front + 0.06,
    cols: 5,
    y0: 10.2,
    y1: 10.2,
    rows: 1,
    w: 2.2,
    h: 3.0,
    frame: k.cream,
    arched: true,
    seed: 8,
  });
  windowGrid(p, k, {
    face: 'E',
    from: zc - 7,
    to: zc + 7,
    fixed: w / 2 + 0.06,
    cols: 4,
    y0: 3.4,
    y1: 10.2,
    rows: 2,
    w: 2.2,
    h: 3.2,
    frame: k.cream,
    arched: true,
  });
  windowGrid(p, k, {
    face: 'W',
    from: zc - 7,
    to: zc + 7,
    fixed: -w / 2 - 0.06,
    cols: 4,
    y0: 3.4,
    y1: 10.2,
    rows: 2,
    w: 2.2,
    h: 3.2,
    frame: k.cream,
    arched: true,
    seed: 3,
  });
  // Balcony rail on the first floor, entrance door and awning, sign board above.
  railing(p, k, -13, front + 1.3, 13, front + 1.3, 0.9, k.black);
  p.box(k.cream, 28, 0.25, 1.6, 0, 7.55, front + 0.6);
  p.box(k.dark, 3.4, 4.4, 0.2, 0, 2.2, front + 0.12);
  p.box(k.red, 5.6, 0.25, 2.4, 0, 4.9, front + 1.2, false, [0.3, 0, 0]);
  nameBoard(p, k, info, 11, 2.2, 0, 12.5, front + 0.25, false);
  // Rooftop porcelain cup-and-saucer ornament.
  p.cyl(k.white, 1.7, 0.2, 9, h + 1.9, zc);
  p.cyl(k.white, 1.0, 1.3, 9, h + 2.6, zc);
  p.torus(k.white, 0.55, 10.1, h + 2.7, zc);
  // Outdoor tables with chairs and parasols.
  for (let i = 0; i < 6; i++) {
    const x = -14 + (i % 3) * 14;
    const z = front + 5 + Math.floor(i / 3) * 7.5;
    p.cyl(k.white, 0.55, 0.08, x, 0.78, z);
    p.cyl(k.dark, 0.07, 0.75, x, 0.4, z);
    for (let c = 0; c < 4; c++) {
      const a = (c / 4) * Math.PI * 2 + 0.4;
      p.box(k.wood, 0.45, 0.07, 0.45, x + Math.sin(a) * 1.05, 0.5, z + Math.cos(a) * 1.05);
      p.box(k.wood, 0.45, 0.45, 0.06, x + Math.sin(a) * 1.3, 0.78, z + Math.cos(a) * 1.3, false, [
        0,
        a,
        0,
      ]);
    }
    p.cyl(k.dark, 0.05, 2.6, x, 1.3, z);
    p.cone(k.accents[i % 6]!, 1.9, 0.7, x, 2.8, z, 12);
  }
  // College Street book stalls on the west side.
  for (let i = 0; i < 4; i++) {
    const z = front + 2 + i * 5.2;
    p.box(k.woodDark, 0.8, 2, 3.8, -18.4, 1, z, true);
    p.box(k.wood, 0.3, 0.1, 3.9, -17.9, 1.2, z);
    for (let b = 0; b < 9; b++) {
      p.box(k.accents[(b + i) % 6]!, 0.2, 0.55, 0.28, -17.8, 1.5, z - 1.6 + b * 0.4);
      p.box(k.accents[(b + i + 3) % 6]!, 0.2, 0.55, 0.28, -17.8, 0.8, z - 1.6 + b * 0.4);
    }
    p.box(k.blue, 1.5, 0.08, 4.2, -18.2, 2.25, z, false, [0, 0, 0.3]);
  }
  tree(p, k, 17, 12, 1.1);
  tree(p, k, 17, 20, 1);
  lamp(p, k, -6, 20, 4.8);
  return p.flush();
}
