import type { LandmarkSite } from '../../landmarkTypes';
import type { Builder } from '../builder';
import { classical, plazaGarden, portico } from './classical';
import {
  type Kit,
  begin,
  bench,
  colonnade,
  gothicWindows,
  hash,
  infoOf,
  lamp,
  nameBoard,
  railing,
  shrub,
  steps,
  windowGrid,
} from './kit';

/** Small domed cupola (drum, ring of lit slits, dome, finial). */
function cupola(
  p: ReturnType<typeof begin>,
  k: Kit,
  x: number,
  y: number,
  z: number,
  r: number,
  dome: 'copper' | 'stone' = 'copper',
): void {
  p.cyl(k.stone, r, r * 0.7, x, y + r * 0.35, z);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    p.box(
      k.win,
      r * 0.3,
      r * 0.4,
      0.14,
      x + Math.sin(a) * (r + 0.05),
      y + r * 0.35,
      z + Math.cos(a) * (r + 0.05),
      false,
      [0, a, 0],
    );
  }
  p.dome(dome === 'copper' ? k.copper : k.stone, r * 1.05, r * 0.95, x, y + r * 0.7, z);
  p.cyl(k.gold, 0.1, r * 0.8, x, y + r * 0.7 + r * 0.95 + r * 0.3, z);
  p.sph(k.gold, 0.22, x, y + r * 0.7 + r * 0.95 + r * 0.7, z);
}

/** Long red building, white columned porticoes, central pediment, end pavilions. */
export function buildWriters(k: Kit, s: LandmarkSite): Builder {
  const p = begin(s);
  const info = infoOf(s.id);
  const h = 15;
  const { front, roofY } = classical(p, k, {
    w: 68,
    d: 20,
    h,
    floors: 3,
    zc: -9,
    wall: k.brick,
    trim: k.stone,
    pilasters: true,
    portico: { cols: 8, w: 20, ph: 11.5, pd: 5.5 },
  });
  // Two secondary porticoes with small pediments.
  for (const x of [-26, 26]) {
    portico(p, k, {
      x,
      front,
      pw: 10,
      cols: 4,
      ph: 7.4,
      pd: 3.5,
      trim: k.stone,
      colR: 0.42,
      nSteps: 3,
    });
  }
  // Verandah colonnades on the first floor between the porticoes.
  for (const [xa, xb] of [
    [-19, -33],
    [19, 33],
  ] as const) {
    colonnade(p, k.stone, 5, xa, xb, 5.4, 4.2, front + 1.4, 0.3);
    p.box(k.stone, Math.abs(xb - xa) + 1, 0.35, 2.6, (xa + xb) / 2, 9.8, front + 1.2);
  }
  // End pavilions rise above the cornice with their own copper cupolas.
  for (const x of [-30, 30]) {
    p.box(k.brick, 9, 2.6, 20.6, x, roofY + 1.3, -9);
    p.box(k.stone, 9.6, 0.4, 21.2, x, roofY + 2.8, -9);
    cupola(p, k, x, roofY + 3, -9, 2.3);
  }
  p.box(k.brick, 20, 2.2, 14, 0, roofY + 1.1, -9);
  p.prism(k.stone, 20.6, 2.6, 15, 0, roofY + 3.4, -9);
  cupola(p, k, 0, roofY + 4.6, -9, 3.2);
  // Plaza.
  plazaGarden(p, k, { w: 70, zFrom: front + 8, zTo: 18, pathW: 10, trees: 6 });
  railing(p, k, -34, 19, -7, 19, 1.0, k.stone);
  railing(p, k, 7, 19, 34, 19, 1.0, k.stone);
  nameBoard(p, k, info, 12, 2.8, -17, 3.4, 14, true);
  p.cyl(k.steel, 0.08, 9, 17, 4.5, 12);
  p.box(k.red, 2.2, 1.3, 0.05, 18.1, 8.2, 12);
  return p.flush();
}

/** White domed building with big columns. */
export function buildGpo(k: Kit, s: LandmarkSite): Builder {
  const p = begin(s);
  const info = infoOf(s.id);
  const { front, roofY } = classical(p, k, {
    w: 44,
    d: 20,
    h: 12,
    floors: 2,
    zc: -9,
    wall: k.stone,
    trim: k.stone,
    pilasters: true,
    portico: { cols: 6, w: 22, ph: 10, pd: 6, colR: 0.75 },
  });
  // Big drum with a ring of columns and a high white dome.
  const cz = -9;
  p.cyl(k.stone, 8, 5, 0, roofY + 2.5, cz);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    p.cyl(k.stone, 0.32, 4.4, Math.sin(a) * 8.3, roofY + 2.5, cz + Math.cos(a) * 8.3);
  }
  for (let i = 0; i < 14; i++) {
    const a = ((i + 0.5) / 14) * Math.PI * 2;
    p.box(k.win, 0.9, 2.4, 0.15, Math.sin(a) * 8.02, roofY + 2.6, cz + Math.cos(a) * 8.02, false, [
      0,
      a,
      0,
    ]);
  }
  p.cyl(k.stone, 8.6, 0.6, 0, roofY + 5.3, cz);
  p.dome(k.stone, 8.2, 8.5, 0, roofY + 5.6, cz);
  p.cyl(k.stone, 1.3, 2.4, 0, roofY + 15.3, cz);
  p.dome(k.stone, 1.5, 1.6, 0, roofY + 16.5, cz);
  p.sph(k.gold, 0.3, 0, roofY + 18.5, cz);
  // Corner turrets of the roofline.
  for (const x of [-20, 20]) {
    p.box(k.stone, 4, 2.4, 4, x, roofY + 1.2, cz + 7);
    p.sph(k.stone, 1.4, x, roofY + 3, cz + 7);
  }
  plazaGarden(p, k, { w: 50, zFrom: front + 9, zTo: 18, pathW: 9, trees: 4 });
  // A pair of period post boxes by the steps (red, original shape).
  for (const x of [-9, 9]) {
    p.cylSolid(k.red, 0.45, 1.5, x, 0.75, front + 13);
    p.dome(k.red, 0.5, 0.35, x, 1.5, front + 13);
  }
  nameBoard(p, k, info, 12, 2.8, -17, 3.2, 17, true);
  return p.flush();
}

/** Gothic red-brown High Court: central tower with spire, turrets, pointed windows, gabled wings. */
export function buildHighCourt(k: Kit, s: LandmarkSite): Builder {
  const p = begin(s);
  const info = infoOf(s.id);
  const zc = -9;
  const front = zc + 9;
  const h = 13;
  p.box(k.stone, 56, 0.4, 20, 0, 0.2, zc);
  p.box(k.redBrown, 54, h, 18, 0, h / 2, zc, true);
  p.box(k.stone, 55, 0.5, 19, 0, 4.4, zc);
  p.box(k.stone, 55, 0.5, 19, 0, 8.8, zc);
  p.box(k.stone, 55, 0.7, 19, 0, h + 0.35, zc);
  // Crenellations along the roofline.
  for (let i = 0; i < 28; i++) {
    const x = -26.5 + i * 1.96;
    p.box(k.stone, 0.9, 0.9, 0.7, x, h + 1.15, front + 0.1);
  }
  // Buttress strips and pointed windows (ground arcade + two upper rows).
  for (let i = 0; i <= 12; i++) p.box(k.stone, 0.7, h, 0.7, -26 + i * 4.33, h / 2, front + 0.3);
  gothicWindows(p, k, {
    from: -24,
    to: 24,
    z: front + 0.08,
    cols: 12,
    y0: 2.5,
    y1: 2.5,
    rows: 1,
    w: 1.7,
    h: 3,
    frame: k.stone,
  });
  gothicWindows(p, k, {
    from: -24,
    to: 24,
    z: front + 0.08,
    cols: 12,
    y0: 6.6,
    y1: 11,
    rows: 2,
    w: 1.5,
    h: 2.2,
    frame: k.stone,
    seed: 4,
  });
  windowGrid(p, k, {
    face: 'E',
    from: zc - 6,
    to: zc + 6,
    fixed: 27.06,
    cols: 4,
    y0: 3,
    y1: 11,
    rows: 3,
    w: 1.5,
    h: 2.2,
    frame: k.stone,
  });
  windowGrid(p, k, {
    face: 'W',
    from: zc - 6,
    to: zc + 6,
    fixed: -27.06,
    cols: 4,
    y0: 3,
    y1: 11,
    rows: 3,
    w: 1.5,
    h: 2.2,
    frame: k.stone,
  });
  // Gabled end blocks with turrets.
  for (const sx of [-1, 1]) {
    const x = sx * 22.5;
    p.box(k.redBrown, 12, 3.5, 20, x, h + 1.75, zc, true);
    p.prism(k.roofRed, 12.5, 5.5, 20.6, x, h + 3.5 + 2.75, zc);
    gothicWindows(p, k, {
      from: x - 3,
      to: x + 3,
      z: front + 1.05,
      cols: 3,
      y0: h + 1.8,
      y1: h + 1.8,
      rows: 1,
      w: 1.2,
      h: 1.7,
      frame: k.stone,
    });
    for (const tx of [-5.2, 5.2]) {
      p.cyl(k.redBrown, 1.1, 21, x + tx, 10.5, front + 0.6);
      p.cone(k.slate, 1.5, 4.5, x + tx, 23.3, front + 0.6, 12);
    }
  }
  // Central tower.
  p.box(k.redBrown, 11, 14, 11, 0, h + 7, zc + 1, true);
  p.box(k.stone, 12, 0.6, 12, 0, h + 14.3, zc + 1);
  p.box(k.redBrown, 9, 6.5, 9, 0, h + 18, zc + 1);
  const tfront = zc + 1 + 5.5;
  gothicWindows(p, k, {
    from: 0,
    to: 0,
    z: tfront + 0.08,
    cols: 1,
    y0: h + 6,
    y1: h + 6,
    rows: 1,
    w: 2,
    h: 3.6,
    frame: k.stone,
  });
  gothicWindows(p, k, {
    from: -2.4,
    to: 2.4,
    z: zc + 1 + 4.55,
    cols: 2,
    y0: h + 18,
    y1: h + 18,
    rows: 1,
    w: 1.5,
    h: 3,
    frame: k.stone,
  });
  // Clock faces on the tower.
  p.cyl(k.glassLit, 1.9, 0.2, 0, h + 11, tfront + 0.05, [Math.PI / 2, 0, 0]);
  p.box(k.black, 0.12, 1.4, 0.12, 0, h + 11.5, tfront + 0.2);
  p.box(k.black, 1.0, 0.1, 0.12, 0.4, h + 11, tfront + 0.2);
  p.cyl(k.glassLit, 1.9, 0.2, 5.55, h + 11, zc + 1, [0, 0, Math.PI / 2]);
  p.cyl(k.glassLit, 1.9, 0.2, -5.55, h + 11, zc + 1, [0, 0, Math.PI / 2]);
  p.pyramid(k.slate, 10, 12, 0, h + 27.8, zc + 1);
  p.cyl(k.gold, 0.08, 4, 0, h + 35.8, zc + 1);
  for (const [tx, tz] of [
    [-4.4, -4.4],
    [4.4, -4.4],
    [-4.4, 4.4],
    [4.4, 4.4],
  ] as const) {
    p.cyl(k.redBrown, 0.9, 9, tx, h + 18.5, zc + 1 + tz);
    p.cone(k.slate, 1.2, 3.4, tx, h + 24.7, zc + 1 + tz, 12);
  }
  // Pointed-arch porch.
  p.box(k.redBrown, 12, 7, 4, 0, 3.5, front + 2);
  p.prism(k.stone, 12.6, 4, 4.4, 0, 9, front + 2);
  p.prism(k.dark, 4.4, 4.2, 0.2, 0, 3.8, front + 4.05);
  p.box(k.dark, 4.4, 3.6, 0.2, 0, 1.8, front + 4.05);
  steps(p, k.stone, 9, 0, front + 6.2, 3, 0.17, 0.55, 0);
  plazaGarden(p, k, { w: 60, zFrom: front + 7, zTo: 18, pathW: 9, trees: 4 });
  nameBoard(p, k, info, 12, 2.8, 19, 3.2, 16, true);
  return p.flush();
}

/** White Doric portico with a clock tower behind it. */
export function buildTownHall(k: Kit, s: LandmarkSite): Builder {
  const p = begin(s);
  const info = infoOf(s.id);
  const { front, roofY } = classical(p, k, {
    w: 40,
    d: 20,
    h: 11,
    floors: 2,
    zc: -9,
    wall: k.stone,
    trim: k.stone,
    arched: true,
    portico: { cols: 6, w: 20, ph: 8.8, pd: 5.5, colR: 0.9 },
  });
  // Clock tower rising from the roof behind the pediment.
  const tz = -7;
  p.box(k.stone, 9, 14, 9, 0, roofY + 7 - 0.4, tz, true);
  p.box(k.stone, 10, 0.7, 10, 0, roofY + 13.6, tz);
  p.box(k.stone, 7.4, 6.5, 7.4, 0, roofY + 17.2, tz);
  for (const [fx, fz, rot] of [
    [0, 3.75, [Math.PI / 2, 0, 0]],
    [0, -3.75, [Math.PI / 2, 0, 0]],
    [3.75, 0, [0, 0, Math.PI / 2]],
    [-3.75, 0, [0, 0, Math.PI / 2]],
  ] as const) {
    p.cyl(k.glassLit, 2.1, 0.22, fx, roofY + 17.2, tz + fz, rot);
    p.box(
      k.black,
      0.14,
      1.5,
      0.12,
      fx + (fz === 0 ? 0 : 0),
      roofY + 17.8,
      tz + fz + (fz > 0 ? 0.15 : fz < 0 ? -0.15 : 0),
    );
  }
  p.box(k.stone, 8.4, 0.6, 8.4, 0, roofY + 20.7, tz);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) p.box(k.stone, 1.1, 5.2, 1.1, sx * 3.4, roofY + 23.3, tz + sz * 3.4);
  p.box(k.win, 5.6, 3.6, 5.6, 0, roofY + 23, tz);
  p.pyramid(k.copper, 9.2, 8, 0, roofY + 28.2, tz);
  p.cyl(k.gold, 0.1, 3.5, 0, roofY + 33.7, tz);
  p.sph(k.gold, 0.25, 0, roofY + 35.5, tz);
  plazaGarden(p, k, { w: 44, zFrom: front + 8, zTo: 18, pathW: 8, trees: 4 });
  nameBoard(p, k, info, 11, 2.6, -14, 3.0, 17, true);
  bench(p, k, 13, 16, 0);
  return p.flush();
}

/** Domed white academic block with a portico, flanking pavilions and a lawn. */
export function buildPresidency(k: Kit, s: LandmarkSite): Builder {
  const p = begin(s);
  const info = infoOf(s.id);
  const zc = -10;
  const { front, roofY } = classical(p, k, {
    w: 58,
    d: 22,
    h: 14,
    floors: 3,
    zc,
    wall: k.stone,
    trim: k.stone,
    winCols: 10,
    pilasters: true,
    portico: { cols: 6, w: 18, ph: 11, pd: 5.5 },
  });
  // Projecting pavilions at either end, each with a little pediment.
  for (const sx of [-1, 1]) {
    const x = sx * 26;
    p.box(k.stone, 12, 15, 4, x, 7.5, front + 2, true);
    p.prism(k.stone, 12.8, 3, 4.4, x, 16.5, front + 2);
    windowGrid(p, k, {
      face: 'S',
      from: x - 3,
      to: x + 3,
      fixed: front + 4.06,
      cols: 2,
      y0: 3,
      y1: 11,
      rows: 3,
      w: 1.5,
      h: 2.4,
      frame: k.stone,
    });
  }
  // Central dome on a tall drum.
  p.cyl(k.stone, 7.5, 5.5, 0, roofY + 2.75, zc);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    p.box(k.win, 1.0, 2.8, 0.15, Math.sin(a) * 7.55, roofY + 3, zc + Math.cos(a) * 7.55, false, [
      0,
      a,
      0,
    ]);
  }
  p.cyl(k.stone, 8, 0.6, 0, roofY + 5.8, zc);
  p.dome(k.stone, 7.5, 7, 0, roofY + 6.1, zc);
  p.cyl(k.gold, 0.12, 3, 0, roofY + 14.6, zc);
  p.sph(k.gold, 0.3, 0, roofY + 16.2, zc);
  // Lawn, path, trees, a low wall with an open gate.
  plazaGarden(p, k, { w: 62, zFrom: front + 8, zTo: 18, pathW: 9, trees: 6 });
  for (const sx of [-1, 1]) {
    p.box(k.stone, 22, 1, 0.5, sx * 17.5, 0.5, 20.4, true);
    p.box(k.stone, 1.2, 2.6, 1.2, sx * 7, 1.3, 20.4, true);
    p.sph(k.stone, 0.6, sx * 7, 3, 20.4);
  }
  for (let i = 0; i < 6; i++) shrub(p, k, -24 + i * 9.6 + hash(i) * 2, front + 11, 1.1);
  lamp(p, k, -12, 14, 5);
  nameBoard(p, k, info, 13, 2.8, 17, 3.0, 16.5, true);
  return p.flush();
}
