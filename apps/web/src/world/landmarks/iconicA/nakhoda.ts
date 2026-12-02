import type { LandmarkSite } from '../../landmarkTypes';
import type { Builder } from '../builder';
import type { GlowSet } from '../glow';
import { std } from '../builder';
import { Local } from './common';

/** Nakhoda Mosque: red-sandstone mosque with two tall minarets, a great arched gateway, domes and a wudu pool. */
export function buildNakhoda(glow: GlowSet, site: LandmarkSite): Builder {
  const L = new Local(site, glow);
  const { m } = L;
  const sand = std(0xb4422f, 0.85);
  const sandDark = std(0x963624, 0.9);
  const trim = std(0xf3ecdc, 0.7);
  const green = std(0x2f7d5a, 0.7);
  L.ground(m.path, 44, 58, 0, 0);
  L.ground(m.path, 8, 22, 0, 16, 0.14);
  L.compound(22, 29, { mat: sandDark, board: ['নাখোদা মসজিদ', 'Nakhoda Mosque'], gate: 9 });

  // Prayer hall: arched red facade with a taller central iwan.
  L.blk(m.grey, 36, 1, 16, 0, 0, -10, true);
  L.blk(sand, 34, 12, 14, 0, 1, -10, true);
  L.blk(trim, 35, 0.7, 15, 0, 13, -10);
  L.blk(sand, 14, 17, 3, 0, 1, -2.5, true);
  L.arch(m.dark, 8.4, 12.5, 0, 1.2, -0.95);
  L.arch(m.win, 6.2, 9.8, 0, 1.3, -0.93);
  L.blk(trim, 14.6, 0.8, 3.4, 0, 18, -2.5);
  for (const s of [-1, 1])
    for (let i = 0; i < 2; i++) {
      L.arch(m.dark, 2.2, 6, s * (6.2 + i * 3.6 + 3), 1.4, -2.95);
      L.arch(m.win, 1.6, 3.4, s * (6.2 + i * 3.6 + 3), 8, -2.95);
    }
  // Domes: one great central dome and four little ones, with finials.
  L.col(sand, 6, 6.6, 3.5, 0, 13.7, -11, 24);
  L.dome(trim, 6, 0, 17.2, -11, 1.1);
  L.ball(m.gold, 0.4, 0, 24.3, -11);
  L.col(m.gold, 0.08, 0.08, 1.4, 0, 24, -11, 6);
  for (const [dx, dz] of [
    [-11, -5],
    [11, -5],
    [-11, -14],
    [11, -14],
  ] as const) {
    L.col(sand, 2.4, 2.6, 2, dx, 13.7, dz, 14);
    L.dome(trim, 2.5, dx, 15.7, dz, 1);
    L.ball(m.gold, 0.2, dx, 18.4, dz);
  }
  // Two tall tapering minarets on the front corners, with balconies and kiosks.
  for (const s of [-1, 1]) {
    const x = s * 18;
    const z = -1;
    L.blk(m.grey, 5, 1, 5, x, 0, z, true);
    L.col(sand, 1.7, 2.2, 22, x, 1, z, 12);
    for (const y of [8, 15, 21]) L.col(trim, 2.3 - y * 0.02, 2.3 - y * 0.02, 0.4, x, y, z, 12);
    L.col(trim, 2.6, 2.6, 0.5, x, 23, z, 12);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      L.col(trim, 0.1, 0.1, 1.2, x + Math.sin(a) * 2.3, 23.5, z + Math.cos(a) * 2.3, 4);
    }
    L.col(green, 1.5, 1.5, 3.5, x, 23.5, z, 12);
    L.dome(trim, 1.7, x, 27, z, 1.1);
    L.col(m.gold, 0.07, 0.07, 1.6, x, 28.7, z, 6);
    L.ball(m.gold, 0.25, x, 30.3, z);
  }
  // Courtyard wudu pool with a low rim, arcade stubs and trees.
  L.blk(trim, 10, 0.5, 6, 0, 0, 12);
  L.ground(m.water, 9, 5, 0, 12, 0.55);
  for (const s of [-1, 1]) {
    L.lampPost(s * 6, 22, 3.6);
    L.lampPost(s * 12, 6, 3.6);
    L.palm(s * 17, 20, 1.1);
    L.tree(s * 18, 10, 1, s > 0);
    L.palm(s * 14, -24, 1);
  }
  return L.b;
}
