import type { LandmarkSite } from '../../landmarkTypes';
import type { Builder } from '../builder';
import { classical, plazaGarden, portico } from './classical';
import {
  type Batch,
  type Kit,
  begin,
  bench,
  colonnade,
  infoOf,
  lamp,
  nameBoard,
  railing,
  shrub,
  tree,
  windowGrid,
} from './kit';

/** A round fountain: kerb, water and a few jets. */
function fountain(p: Batch, k: Kit, x: number, z: number, r: number): void {
  p.cylSolid(k.stone, r, 0.5, x, 0.25, z);
  p.cyl(k.water, r - 0.35, 0.52, x, 0.27, z);
  p.cyl(k.stone, 0.4, 1.6, x, 0.9, z);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    p.bar(k.white, 0.05, x, 1.7, z, x + Math.sin(a) * 1.4, 0.7, z + Math.cos(a) * 1.4);
  }
  p.bar(k.white, 0.07, x, 1.7, z, x, 3.2, z);
}

/** Modern auditorium with a tiered roof, glass foyer, canopy and fins. */
export function buildRabindraSadan(k: Kit, s: LandmarkSite): Builder {
  const p = begin(s);
  const info = infoOf(s.id);
  // Hall body and stepped (tiered) roof in white and terracotta bands.
  p.box(k.concrete, 34, 9, 18, 0, 4.5, -9, true);
  const tiers: [number, number, number][] = [
    [34, 18, 9],
    [28, 15, 11.4],
    [22, 12, 13.8],
    [15, 9, 16.2],
  ];
  tiers.forEach(([w, d, y], i) => {
    p.box(k.stone, w + 0.8, 0.5, d + 0.8, 0, y + 0.25, -9 - i * 1.5);
    if (i > 0) p.box(k.brick, w, 2.2, d, 0, y + 1.1, -9 - i * 1.5, true);
  });
  p.box(k.stone, 16, 0.6, 10, 0, 17.4, -14, false, [-0.12, 0, 0]);
  // Fly tower at the back.
  p.box(k.concreteDark, 22, 14, 7, 0, 7, -17, true);
  // Glass foyer, mullions, canopy on slim columns.
  p.box(k.glassLit, 26, 5.6, 0.3, 0, 3.1, 0.2);
  for (let i = 0; i <= 13; i++) p.box(k.dark, 0.14, 5.8, 0.2, -13 + i * 2, 3.1, 0.35);
  p.box(k.dark, 26.2, 0.2, 0.25, 0, 3.2, 0.4);
  p.box(k.stone, 30, 0.5, 8, 0, 6.5, 4);
  p.box(k.brick, 30.2, 0.35, 8.2, 0, 6.9, 4);
  for (let i = 0; i < 8; i++) p.cylSolid(k.stone, 0.22, 6.3, -13 + i * (26 / 7), 3.15, 7.6);
  // Vertical fins across the upper front.
  for (let i = 0; i < 17; i++) p.box(k.stone, 0.35, 5, 0.9, -16 + i * 2, 11.8, 0.4);
  // Lit slit windows on the hall flanks.
  windowGrid(p, k, {
    face: 'E',
    from: -15,
    to: -3,
    fixed: 17.06,
    cols: 4,
    y0: 5,
    y1: 7,
    rows: 2,
    w: 1.2,
    h: 1.6,
  });
  windowGrid(p, k, {
    face: 'W',
    from: -15,
    to: -3,
    fixed: -17.06,
    cols: 4,
    y0: 5,
    y1: 7,
    rows: 2,
    w: 1.2,
    h: 1.6,
  });
  // Round stair tower.
  p.cylSolid(k.concrete, 3, 13, -21, 6.5, -4);
  for (let i = 0; i < 5; i++) p.box(k.win, 0.5, 1.6, 0.2, -21, 2 + i * 2.4, -1.05);
  fountain(p, k, 14, 14, 3.4);
  plazaGarden(p, k, { w: 50, zFrom: 11, zTo: 18, pathW: 10, trees: 4, lamps: false });
  lamp(p, k, -8, 13, 5);
  lamp(p, k, 8, 13, 5);
  bench(p, k, -18, 14, 0);
  nameBoard(p, k, info, 11, 2.6, -12, 3.0, 17.5, true);
  return p.flush();
}

/** Modern cultural centre: three cinema halls of different shapes, canopy, posters, amphitheatre. */
export function buildNandan(k: Kit, s: LandmarkSite): Builder {
  const p = begin(s);
  const info = infoOf(s.id);
  const zf = -2;
  // Foyer/office block in terracotta brick with a long lit window band.
  p.box(k.brick, 46, 8, 14, 0, 4, -9, true);
  p.box(k.stone, 47, 0.5, 15, 0, 8.25, -9);
  p.box(k.glassLit, 40, 1.6, 0.2, 0, 5.8, zf + 0.12);
  p.box(k.dark, 40.4, 0.2, 0.25, 0, 6.7, zf + 0.15);
  p.box(k.dark, 40.4, 0.2, 0.25, 0, 4.9, zf + 0.15);
  // Cinema halls rising behind: drum, tall box and a wedge.
  p.cylSolid(k.concrete, 8.5, 15, -18, 7.5, -13);
  p.cyl(k.concreteDark, 8.8, 0.6, -18, 15.3, -13);
  p.dome(k.stone, 8.5, 3, -18, 15.6, -13);
  p.box(k.concrete, 15, 17, 14, 1, 8.5, -15, true);
  p.box(k.concreteDark, 15.6, 0.7, 14.6, 1, 17.3, -15);
  p.box(k.brick, 14, 12, 14, 19, 6, -14, true);
  p.box(k.stone, 14.6, 0.6, 14.6, 19, 12.3, -14, false, [-0.16, 0, 0]);
  p.box(k.glassLit, 0.2, 5, 11, -9.9, 11, -14);
  // Marquee canopy with lit underside and signs-free poster frames in abstract colour blocks.
  p.box(k.concreteDark, 36, 0.4, 5, 0, 5, 1.5);
  p.box(k.win, 35, 0.12, 4.4, 0, 4.76, 1.5);
  for (const x of [-17, -6, 6, 17]) p.cylSolid(k.steel, 0.18, 5, x, 2.5, 3.8);
  for (let i = 0; i < 6; i++) {
    const m = k.accents[i % k.accents.length]!;
    p.box(k.dark, 2.7, 3.7, 0.16, -15 + i * 6, 3.0, zf + 0.1);
    p.box(m, 2.3, 3.3, 0.18, -15 + i * 6, 3.0, zf + 0.14);
    p.box(k.white, 1.2, 0.5, 0.2, -15 + i * 6, 3.8, zf + 0.16);
  }
  // Semi-circular amphitheatre of low concrete seats facing a stage slab.
  const cx = 0;
  const cz = 12;
  for (let ring = 0; ring < 3; ring++) {
    const r = 6 + ring * 2.2;
    const n = 9 + ring * 2;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (0.06 + (0.88 * i) / (n - 1));
      const x = cx + Math.cos(a) * r;
      const z = cz - Math.sin(a) * r * 0.6;
      p.box(k.concrete, 2.0, 0.28 + ring * 0.06, 0.9, x, 0.2 + ring * 0.03, z, false, [
        0,
        a - Math.PI / 2 + 0.0,
        0,
      ]);
    }
  }
  p.cyl(k.concreteDark, 3.6, 0.3, cx, 0.15, cz + 1);
  for (const x of [-22, 22]) {
    tree(p, k, x, 12, 1.1);
    tree(p, k, x * 0.8, 6, 0.9);
  }
  lamp(p, k, -10, 16, 5);
  lamp(p, k, 10, 16, 5);
  nameBoard(p, k, info, 11, 2.6, -24, 3, 17.5, true);
  shrub(p, k, 20, 16, 1.2);
  return p.flush();
}

/** White building with a round domed hall and a four-column porch. */
export function buildAcademy(k: Kit, s: LandmarkSite): Builder {
  const p = begin(s);
  const info = infoOf(s.id);
  // Two gallery wings.
  for (const sx of [-1, 1]) {
    const x = sx * 15.5;
    p.box(k.stone, 14, 9, 15, x, 4.5, -10, true);
    p.box(k.stone, 15, 0.7, 16, x, 9.35, -10);
    windowGrid(p, k, {
      face: 'S',
      from: x - 4,
      to: x + 4,
      fixed: -2.44,
      cols: 3,
      y0: 3,
      y1: 6.4,
      rows: 2,
      w: 1.7,
      h: 2.2,
      frame: k.cream,
      arched: true,
    });
    windowGrid(p, k, {
      face: sx > 0 ? 'E' : 'W',
      from: -14,
      to: -6,
      fixed: sx * 22.56,
      cols: 3,
      y0: 3,
      y1: 6.4,
      rows: 2,
      w: 1.7,
      h: 2.2,
      frame: k.cream,
      arched: true,
    });
  }
  // Round hall: drum with lit windows, ring cornice, big dome.
  const rz = -7;
  p.cylSolid(k.stone, 9.4, 11, 0, 5.5, rz);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    p.box(k.win, 1.3, 3.2, 0.16, Math.sin(a) * 9.45, 6, rz + Math.cos(a) * 9.45, false, [0, a, 0]);
    p.cyl(k.stone, 0.28, 8, Math.sin(a + 0.19) * 9.7, 5, rz + Math.cos(a + 0.19) * 9.7);
  }
  p.cyl(k.stone, 10.1, 0.8, 0, 11.4, rz);
  p.dome(k.stone, 9.6, 6.5, 0, 11.8, rz);
  p.cyl(k.stone, 1.1, 1.8, 0, 18.9, rz);
  p.dome(k.stone, 1.3, 1.1, 0, 19.8, rz);
  p.sph(k.gold, 0.25, 0, 21.2, rz);
  // Porch.
  portico(p, k, {
    x: 0,
    front: rz + 9.4,
    pw: 12,
    cols: 4,
    ph: 6.2,
    pd: 4,
    trim: k.stone,
    colR: 0.4,
    nSteps: 4,
  });
  // Garden: lawn, paths, pond with lotus pads, trees.
  p.box(k.path, 7, 0.06, 7, 0, 0.04, 14);
  for (const sx of [-1, 1]) {
    p.box(k.grass, 17, 0.06, 12, sx * 14, 0.04, 12);
    p.disc(k.water, 3.4, 2.4, sx * 14, 0.1, 12);
    p.disc(k.greens[1]!, 0.5, 0.5, sx * 14 + 0.8, 0.12, 12.4);
    p.disc(k.greens[1]!, 0.4, 0.4, sx * 14 - 1.2, 0.12, 11.4);
    tree(p, k, sx * 22, 8, 1.2);
    tree(p, k, sx * 20, 16, 1);
    railing(p, k, sx * 5, 18.5, sx * 24, 18.5, 0.9, k.stone);
  }
  lamp(p, k, -5, 16, 4.8);
  lamp(p, k, 5, 16, 4.8);
  nameBoard(p, k, info, 11, 2.6, 0, 4.2, 18, true);
  return p.flush();
}

/** Long white museum with two-storey colonnades and a central pediment. */
export function buildMuseum(k: Kit, s: LandmarkSite): Builder {
  const p = begin(s);
  const info = infoOf(s.id);
  const zc = -8;
  const { front, roofY } = classical(p, k, {
    w: 64,
    d: 18,
    h: 14,
    floors: 2,
    zc,
    wall: k.stone,
    trim: k.cream,
    winCols: 12,
    arched: true,
    portico: { cols: 6, w: 16, ph: 11.5, pd: 7 },
  });
  // Two-storey colonnade (verandah) along both wings.
  for (const [xa, xb] of [
    [-31, -10],
    [10, 31],
  ] as const) {
    const n = 8;
    colonnade(p, k.stone, n, xa, xb, 0.1, 5.4, front + 2.4, 0.38);
    colonnade(p, k.stone, n, xa, xb, 7.1, 5.4, front + 2.4, 0.38);
    p.box(k.stone, xb - xa + 1.4, 0.4, 3.4, (xa + xb) / 2, 6.9, front + 1.8);
    p.box(k.stone, xb - xa + 1.4, 0.5, 3.4, (xa + xb) / 2, 12.9, front + 1.8);
    railing(p, k, xa, front + 3.9, xb, front + 3.9, 0.9, k.stone);
    p.box(k.stone, xb - xa + 1, 1.2, 0.3, (xa + xb) / 2, 7.7, front + 3.9);
  }
  // Roof balustrade and corner pavilions with small pediments.
  for (const sx of [-1, 1]) {
    p.box(k.stone, 8, 2.2, 18.4, sx * 29, roofY + 1.1, zc);
    p.prism(k.stone, 8.4, 1.8, 18.8, sx * 29, roofY + 3.1, zc);
  }
  // Courtyard: railed forecourt with an open gate, lawn, trees, lamps.
  plazaGarden(p, k, { w: 64, zFrom: front + 9, zTo: 18, pathW: 10, trees: 6 });
  railing(p, k, -32, 19.5, -6, 19.5, 1.2);
  railing(p, k, 6, 19.5, 32, 19.5, 1.2);
  for (const sx of [-1, 1]) {
    p.box(k.stone, 1.1, 2.4, 1.1, sx * 5.8, 1.2, 19.5, true);
    p.sph(k.stone, 0.5, sx * 5.8, 2.7, 19.5);
  }
  bench(p, k, -14, 13, 0);
  bench(p, k, 14, 13, 0);
  nameBoard(p, k, info, 13, 2.8, -22, 3.0, 17, true);
  return p.flush();
}
