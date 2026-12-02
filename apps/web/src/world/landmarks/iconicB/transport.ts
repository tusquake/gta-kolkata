import type { LandmarkSite } from '../../landmarkTypes';
import type { Builder } from '../builder';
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
  slab,
  tree,
  windowGrid,
} from './kit';

interface StationStyle {
  wall: keyof Pick<Kit, 'brick' | 'brickDark' | 'redBrown'>;
  /** Tower cap: pyramidal spire (Sealdah) or domed cupola (Howrah). */
  cap: 'spire' | 'dome';
  platforms: number;
}

function station(p: Batch, k: Kit, s: LandmarkSite, style: StationStyle): void {
  const info = infoOf(s.id);
  const wall = k[style.wall];
  const hz = s.d / 2 - 10; // façade z
  const hd = 12;
  const hc = hz - hd / 2;
  const h = 12;

  // Headhouse: two long blocks with an open central passage under the clock tower.
  for (const sx of [-1, 1]) {
    p.box(wall, 25, h, hd, sx * 18.5, h / 2, hc, true);
    p.box(k.stone, 26, 0.5, hd + 1, sx * 18.5, h + 0.25, hc);
    p.box(k.stone, 26, 0.35, hd + 0.5, sx * 18.5, 5.2, hc);
    // Arched ground-floor openings (dark arches) and lit upper windows.
    windowGrid(p, k, {
      face: 'S',
      from: sx * 18.5 - 9,
      to: sx * 18.5 + 9,
      fixed: hz + 0.06,
      cols: 5,
      y0: 2.6,
      y1: 2.6,
      rows: 1,
      w: 2,
      h: 3.2,
      frame: k.stone,
      arched: true,
      seed: 3,
    });
    windowGrid(p, k, {
      face: 'S',
      from: sx * 18.5 - 9,
      to: sx * 18.5 + 9,
      fixed: hz + 0.06,
      cols: 5,
      y0: 8.4,
      y1: 8.4,
      rows: 1,
      w: 1.5,
      h: 2.6,
      frame: k.stone,
      arched: true,
      seed: 9,
    });
    windowGrid(p, k, {
      face: 'N',
      from: sx * 18.5 - 9,
      to: sx * 18.5 + 9,
      fixed: hz - hd - 0.06,
      cols: 5,
      y0: 3,
      y1: 8.4,
      rows: 2,
      w: 1.6,
      h: 2.6,
      frame: k.stone,
      arched: true,
      seed: 5,
    });
    // End pavilion with gable and turrets.
    const ex = sx * 30.5;
    p.box(wall, 9, h + 3, hd + 2, ex, (h + 3) / 2, hc + 1, true);
    p.prism(k.slate, 9.6, 4.6, hd + 2.6, ex, h + 3 + 2.3, hc + 1);
    p.box(k.stone, 9.8, 0.4, hd + 2.4, ex, h + 3, hc + 1);
    windowGrid(p, k, {
      face: 'S',
      from: ex,
      to: ex,
      fixed: hz + 2.06,
      cols: 1,
      y0: 3,
      y1: 9,
      rows: 2,
      w: 2,
      h: 3,
      frame: k.stone,
      arched: true,
      seed: 2,
    });
    for (const tx of [-3.8, 3.8]) {
      p.cyl(wall, 0.9, h + 6, ex + tx, (h + 6) / 2, hz + 1.8);
      p.cone(k.slate, 1.2, 3, ex + tx, h + 7.5, hz + 1.8, 12);
    }
  }
  // Central tower over the passage.
  p.box(wall, 12.4, 5, hd, 0, 9.5, hc, true); // lintel block over the opening
  p.box(wall, 11, 11, 11, 0, 17.5, hc, true);
  p.box(k.stone, 12, 0.6, 12, 0, 23.3, hc);
  p.box(wall, 9.2, 5.5, 9.2, 0, 26.4, hc);
  for (const [dx, dz, rot] of [
    [0, 5.75, [Math.PI / 2, 0, 0]],
    [0, -5.75, [Math.PI / 2, 0, 0]],
    [5.75, 0, [0, 0, Math.PI / 2]],
    [-5.75, 0, [0, 0, Math.PI / 2]],
  ] as const) {
    p.cyl(k.glassLit, 2.1, 0.22, dx, 20, hc + dz, rot);
  }
  p.box(k.black, 0.14, 1.5, 0.12, 0, 20.6, hc + 5.9);
  p.box(k.black, 1.0, 0.1, 0.12, 0.4, 20, hc + 5.9);
  p.box(k.win, 6.2, 3.4, 9.5, 0, 26.4, hc);
  p.box(k.win, 9.5, 3.4, 6.2, 0, 26.4, hc);
  if (style.cap === 'spire') {
    p.pyramid(k.slate, 10, 10, 0, 34.2, hc);
    p.cyl(k.gold, 0.08, 4, 0, 41.2, hc);
  } else {
    p.cyl(k.stone, 4.6, 1.2, 0, 29.8, hc);
    p.dome(k.copper, 4.8, 4.6, 0, 30.4, hc);
    p.cyl(k.gold, 0.08, 3, 0, 36.8, hc);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        p.cyl(wall, 0.8, 3, sx * 4.2, 24.8, hc + sz * 4.2);
        p.dome(k.copper, 0.9, 1.2, sx * 4.2, 26.3, hc + sz * 4.2);
      }
  }
  // Porte-cochère canopy over the passage and the plaza forecourt.
  p.box(k.steel, 14, 0.4, 5, 0, 5.6, hz + 2.5);
  p.box(k.stone, 14.4, 0.3, 5.4, 0, 5.9, hz + 2.5);
  for (const sx of [-1, 1]) p.cylSolid(k.stone, 0.35, 5.6, sx * 6.6, 2.8, hz + 4.6);

  // Platforms, tracks, canopies, parked trains behind the headhouse.
  const zTop = hz - hd - 1;
  const zEnd = -s.d / 2 + 2;
  const len = zTop - zEnd;
  const zMid = (zTop + zEnd) / 2;
  const nP = style.platforms;
  const pitch = 16;
  const px = (i: number) => (i - (nP - 1) / 2) * pitch;
  for (let i = 0; i < nP; i++) {
    const x = px(i);
    slab(p, k.concrete, 8, len, x, zMid, 0.12, 0.24);
    p.box(k.marking, 0.25, 0.26, len, x - 3.9, 0.13, zMid);
    p.box(k.marking, 0.25, 0.26, len, x + 3.9, 0.13, zMid);
    // Canopy: steel gable on two rows of posts, lit lamps beneath.
    for (let z = zEnd + 3; z <= zTop - 2; z += 6) {
      for (const sx of [-3.4, 3.4]) p.cyl(k.steel, 0.16, 5.4, x + sx, 2.7, z);
      p.sph(k.lampBulb, 0.22, x, 4.9, z);
    }
    p.prism(k.steel, 11.5, 2.4, len, x, 5.4 + 1.2, zMid);
    p.box(k.concreteDark, 11.5, 0.25, len, x, 5.45, zMid);
    for (let n = 0; n < 3; n++) {
      p.box(k.blue, 1.6, 0.8, 0.12, x + 2.2, 3.7, zEnd + 6 + n * (len / 3));
      p.box(k.white, 1.2, 0.5, 0.14, x + 2.2, 3.7, zEnd + 6 + n * (len / 3));
    }
    if (i < nP - 1) {
      // Tracks between this platform and the next: two rails and sleepers.
      const tx = x + pitch / 2;
      for (const dx of [-0.72, 0.72]) p.box(k.steel, 0.12, 0.16, len, tx + dx, 0.08, zMid);
      for (let z = zEnd + 0.5; z < zTop; z += 1.2) p.box(k.woodDark, 2.2, 0.08, 0.28, tx, 0.04, z);
      p.box(k.concreteDark, 4.8, 0.05, len, tx, 0.025, zMid);
      if (i % 2 === 0) {
        // A parked passenger train: three coaches, teal body, lit windows. Solid like real rolling stock.
        for (let c = 0; c < 3; c++) {
          const cz = zEnd + 6 + c * 8.6;
          const body = i === 0 ? k.teal : k.blue;
          p.box(body, 3, 3.4, 8.2, tx, 2.1, cz, true);
          p.box(k.white, 3.04, 0.35, 8.24, tx, 3.5, cz);
          p.box(k.win, 3.08, 1.0, 7.2, tx, 2.7, cz);
          p.box(k.dark, 2.8, 0.5, 7.8, tx, 0.45, cz);
          p.box(k.steel, 2.6, 0.2, 6.8, tx, 3.9, cz);
        }
      }
    }
  }
  // Buffer stops at the platform ends.
  for (let i = 0; i < nP - 1; i++)
    p.box(k.red, 2.4, 1, 0.5, px(i) + pitch / 2, 0.6, zEnd - 0.2, true);

  // Forecourt: paving, trees, lamps, taxi-rank bays, kiosk, benches.
  slab(p, k.path, 66, s.d / 2 - hz + 8, 0, hz + (s.d / 2 - hz) / 2, 0.04);
  for (let i = 0; i < 6; i++) tree(p, k, -27 + i * 10.8, s.d / 2 - 2.5, 0.95);
  for (let i = 0; i < 5; i++) {
    p.box(k.accents[i % 6]!, 1.6, 0.9, 3.6, -12 + i * 6, 0.6, hz + 9);
    p.box(k.glassDark, 1.4, 0.45, 1.6, -12 + i * 6, 1.25, hz + 9.4);
  }
  p.box(k.accents[2]!, 3, 2.6, 3, 24, 1.3, hz + 8, true);
  p.box(k.concreteDark, 3.6, 0.3, 3.6, 24, 2.7, hz + 8);
  lamp(p, k, -8, hz + 5, 5.5);
  lamp(p, k, 8, hz + 5, 5.5);
  bench(p, k, -16, hz + 5, 0);
  railing(p, k, -33, s.d / 2 - 1, -7, s.d / 2 - 1, 1.0);
  railing(p, k, 7, s.d / 2 - 1, 33, s.d / 2 - 1, 1.0);
  nameBoard(p, k, info, 12, 2.8, -22, 3.3, hz + 6, true);
  colonnade(p, k.stone, 2, -5.2, 5.2, 0.1, 5.5, hz + 0.9, 0.3);
}

export function buildSealdah(k: Kit, s: LandmarkSite): Builder {
  const p = begin(s);
  station(p, k, s, { wall: 'brick', cap: 'spire', platforms: 5 });
  return p.flush();
}

export function buildHowrahStation(k: Kit, s: LandmarkSite): Builder {
  const p = begin(s);
  station(p, k, s, { wall: 'brickDark', cap: 'dome', platforms: 5 });
  return p.flush();
}

/** Cable-stayed bridge across the river column: H pylons, two cable fans each, decorative deck. */
export function buildSetu(k: Kit, s: LandmarkSite): Builder {
  const p = begin(s);
  const info = infoOf(s.id);
  const deckY = 13;
  const half = 40.5;
  // Deck: road slab, white edge girders, railings, lamps.
  p.box(k.concreteDark, half * 2, 1.0, 12, 0, deckY - 0.5, 0);
  p.box(k.asphalt, half * 2, 0.08, 10.4, 0, deckY + 0.04, 0);
  for (let x = -half + 2; x < half; x += 6) p.box(k.marking, 2.4, 0.04, 0.2, x, deckY + 0.1, 0);
  for (const sz of [-1, 1]) {
    p.box(k.stone, half * 2, 1.3, 0.6, 0, deckY - 0.1, sz * 6.1);
    p.box(k.stone, half * 2, 0.12, 0.2, 0, deckY + 1.15, sz * 5.7);
    for (let x = -half + 1; x <= half; x += 4) {
      p.cyl(k.stone, 0.06, 1.1, x, deckY + 0.6, sz * 5.7);
      if ((x + half) % 8 === 1) {
        p.cyl(k.dark, 0.06, 2.6, x, deckY + 1.3, sz * 5.7);
        p.sph(k.lampBulb, 0.26, x, deckY + 2.7, sz * 5.7);
      }
    }
  }
  // Under-deck ribs.
  for (let x = -half + 3; x < half; x += 6) p.box(k.concrete, 0.5, 1.6, 11, x, deckY - 1.6, 0);
  // Abutments on the banks (solid), piers in the water.
  for (const sx of [-1, 1]) {
    p.box(k.concrete, 4, deckY + 1, 14, sx * 38.5, (deckY - 1) / 2, 0, true);
    p.box(k.concreteDark, 4.6, 0.7, 14.6, sx * 38.5, deckY - 0.6, 0);
  }
  // Pylons: two H-shaped towers, legs either side of the deck.
  const px = 17;
  const legH = 54;
  for (const sx of [-1, 1]) {
    const x = sx * px;
    p.box(k.concrete, 7, 9, 19, x, -0.5, 0, true); // foundation in the river
    for (const sz of [-1, 1]) {
      p.box(k.stone, 2.4, legH, 2.4, x, legH / 2 - 4, sz * 7.8, false);
      p.box(k.stone, 2.8, 6, 2.8, x, 4, sz * 7.8, true);
      p.pyramid(k.stone, 2.4, 3, x, legH - 2.5, sz * 7.8);
    }
    for (const y of [24, 40, 50]) p.box(k.stone, 2, 1.8, 17, x, y, 0);
    p.sph(k.lantern, 0.45, x, legH - 0.8, 7.8);
    p.sph(k.lantern, 0.45, x, legH - 0.8, -7.8);
    // Cable fans: eight cables out to the shore and eight back toward mid-span, both planes.
    for (const sz of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const top = 29 + i * 2.9;
        const outer = x + sx * (3.2 + i * 3.25);
        const inner = x - sx * (2.5 + i * 1.75);
        p.bar(k.white, 0.07, x, top, sz * 7.1, outer, deckY + 0.7, sz * 5.9);
        p.bar(k.white, 0.07, x, top, sz * 7.1, inner, deckY + 0.7, sz * 5.9);
      }
    }
  }
  nameBoard(p, k, info, 12, 2.6, 0, deckY + 2.3, 6.9, false);
  return p.flush();
}
