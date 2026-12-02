import type { LandmarkSite } from '../../landmarkTypes';
import type { Builder } from '../builder';
import type { GlowSet } from '../glow';
import { std } from '../builder';
import { Local } from './common';

/** Belur Math: a white fusion temple (Hindu, Islamic, Buddhist and Christian motifs) with a great arched entrance. */
export function buildBelurMath(glow: GlowSet, site: LandmarkSite): Builder {
  const L = new Local(site, glow);
  const { m } = L;
  const sand = std(0xd8d0bc, 0.8);
  const accent = std(0xc9b88c, 0.8);
  L.ground(m.lawn, 60, 64, 0, 0);
  L.ground(m.path, 10, 40, 0, 12, 0.14);
  L.ground(m.path, 36, 12, 0, -2, 0.13);
  L.compound(30, 32, { mat: m.white, board: ['বেলুড় মঠ', 'Belur Math'], boardH: 2.2 });

  // Raised platform and the main hall.
  L.blk(m.grey, 38, 1.2, 36, 0, 0, -8, true);
  L.blk(sand, 36, 0.8, 34, 0, 1.2, -8);
  L.blk(m.white, 28, 16, 22, 0, 2, -8, true);
  L.blk(accent, 29, 0.8, 23, 0, 18, -8);
  L.blk(accent, 29, 0.6, 23, 0, 9, -8);
  // Great central arch (iwan) at the front, glowing within.
  L.blk(m.white, 12, 15, 2, 0, 2, 3.5);
  L.arch(m.dark, 8, 11, 0, 2, 4.6);
  L.arch(m.win, 6, 8.5, 0, 2.2, 4.62);
  for (const s of [-1, 1]) {
    L.pillars(m.white, 1, s * 5.4, 0, 5, 2, 12, 0.6);
    L.chhatri(m.white, m.white, s * 6.2, 17, 4.5, 1.1);
  }
  L.steps(m.grey, 14, 0, 9.5, 4, 0.3, 1);
  // Flanking wings with arched windows and their own domes.
  for (const s of [-1, 1]) {
    L.blk(m.white, 10, 11, 20, s * 19, 2, -7, true);
    L.blk(accent, 10.6, 0.6, 20.6, s * 19, 13, -7);
    L.dome(m.white, 4.4, s * 19, 13.6, -7, 1);
    L.col(m.gold, 0.12, 0.12, 2, s * 19, 18.2, -7, 6);
    for (let i = 0; i < 3; i++) {
      L.arch(m.win, 1.8, 4.6, s * 19 + (i - 1) * 3.2, 4, 3.1);
      L.arch(m.win, 1.8, 4.6, s * 14.05, 4, -13 + i * 6, 'x');
    }
  }
  // Central drum and big dome, ring of small domes, tall finial.
  L.col(m.white, 8.5, 9, 4, 0, 18.6, -9, 32);
  L.col(m.win, 8.6, 8.6, 0.6, 0, 20.4, -9, 32);
  L.dome(m.white, 8.5, 0, 22.6, -9, 1.05);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    L.chhatri(m.white, m.white, Math.sin(a) * 10.5, 18.6, -9 + Math.cos(a) * 8.5, 0.9);
  }
  L.col(m.white, 0.3, 0.5, 3, 0, 31.5, -9, 8);
  L.ball(m.gold, 0.5, 0, 35, -9);
  // Rear apse and four corner towers.
  L.col(m.white, 7, 7, 12, 0, 2, -22, 20, true);
  for (const dx of [-1, 1])
    for (const dz of [-1, 1]) L.chhatri(m.white, m.white, dx * 12.5, 18.8, -8 + dz * 9.5, 1.2);
  // Garden: lawns, trees, lamps.
  for (const s of [-1, 1]) {
    L.lampPost(s * 6, 26, 3.6);
    L.lampPost(s * 6, 15, 3.6);
    L.tree(s * 22, 26, 1.2, s > 0);
    L.palm(s * 25, 14, 1.1);
    L.palm(s * 26, -2, 1.1);
    L.tree(s * 23, -26, 1.2, true);
  }
  return L.b;
}
