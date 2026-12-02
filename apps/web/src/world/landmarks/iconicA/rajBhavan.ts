import type { LandmarkSite } from '../../landmarkTypes';
import type { Builder } from '../builder';
import type { GlowSet } from '../glow';
import { std } from '../builder';
import { Local } from './common';

/** Raj Bhavan: a grand white-and-cream domed mansion with a pillared portico, wings and sweeping lawns. */
export function buildRajBhavan(glow: GlowSet, site: LandmarkSite): Builder {
  const L = new Local(site, glow);
  const { m } = L;
  const white = std(0xe6dfc9, 0.6);
  const cream = std(0xd6c79c, 0.7);
  const dome = std(0xdad5c6, 0.45, 0.1);
  L.ground(m.lawn, 54, 54, 0, 0);
  L.ground(m.path, 6, 20, 0, 17, 0.14);
  L.ground(m.path, 22, 22, 0, 13, 0.13);
  L.compound(27, 27, { mat: white, board: ['রাজভবন', 'Raj Bhavan'], gate: 11, boardH: 2.4 });

  // Main block with cornice and parapet.
  L.blk(m.grey, 38, 1.2, 20, 0, 0, -10, true);
  L.blk(white, 34, 13, 16, 0, 1.2, -10, true);
  L.blk(cream, 35, 0.8, 17, 0, 14.2, -10);
  for (let i = -7; i <= 7; i++) L.blk(white, 0.8, 1, 0.8, i * 2.3, 15, -2.2);
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++) {
      L.arch(m.win, 1.5, 3.6, s * (6 + i * 2.8) + s * 1, 2.6, -1.9);
      L.arch(m.win, 1.5, 3.6, s * (6 + i * 2.8) + s * 1, 8, -1.9);
    }
  // Central portico: six columns, entablature, pediment and grand steps.
  L.blk(cream, 16, 1, 8, 0, 0, 3);
  L.pillars(white, 6, -6, 2.4, 6.5, 1, 11.5, 0.55);
  L.blk(white, 16.4, 1.2, 8.4, 0, 12.5, 3);
  L.gable(white, 16.4, 3.2, 8.4, 0, 13.7, 3);
  L.arch(m.win, 3, 5.4, 0, 1.2, -1.85);
  L.steps(m.grey, 11, 0, 8.5, 4, 0.3, 1);
  // Great dome on a colonnaded drum, with lantern and finial.
  L.col(white, 6.6, 7, 3.4, 0, 15, -10, 28);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    L.col(cream, 0.28, 0.28, 3.2, Math.sin(a) * 6.9, 15, -10 + Math.cos(a) * 6.9, 6);
  }
  L.col(m.win, 6.7, 6.7, 0.7, 0, 16.6, -10, 28);
  L.dome(dome, 6.5, 0, 18.4, -10, 1.0);
  L.col(white, 1, 1.2, 1.8, 0, 24.7, -10, 12);
  L.dome(white, 1.2, 0, 26.5, -10, 1);
  L.col(m.gold, 0.07, 0.07, 2, 0, 27.6, -10, 6);
  L.ball(m.gold, 0.3, 0, 29.6, -10);
  // Forward wings with their own lit windows and small domes.
  for (const s of [-1, 1]) {
    L.blk(white, 9, 10.5, 24, s * 21.5, 0, -8, true);
    L.blk(cream, 9.8, 0.7, 24.8, s * 21.5, 10.5, -8);
    L.dome(cream, 3.2, s * 21.5, 11.2, -8, 0.9);
    L.ball(m.gold, 0.25, s * 21.5, 14.2, -8);
    for (let i = 0; i < 4; i++) {
      L.arch(m.win, 1.4, 3.2, s * 21.5 + 0, 2.5, -17 + i * 5.6, 'z');
      L.arch(m.win, 1.4, 3.2, s * 17.0, 2.5, -17 + i * 5.6, 'x');
    }
    L.pillars(white, 3, s * 21.5 - 3, 3, 4.6, 0, 6.5, 0.35);
    L.blk(cream, 10, 0.5, 2, s * 21.5, 6.5, 4.6);
  }
  // Fountain in the forecourt, lamps, flowerbeds and trees on the lawns.
  L.col(white, 2.6, 2.8, 0.7, 0, 0.1, 16, 20);
  L.ground(m.water, 4.8, 4.8, 0, 16, 0.7);
  L.col(white, 0.3, 0.5, 2.6, 0, 0.7, 16, 8);
  L.ball(white, 0.55, 0, 3.4, 16);
  for (const s of [-1, 1]) {
    L.lampPost(s * 8, 24, 3.8);
    L.lampPost(s * 8, 10, 3.8);
    L.tree(s * 16, 18, 1.3, s > 0);
    L.palm(s * 22, 15, 1.2);
    L.tree(s * 14, 8, 1.1, true);
    L.palm(s * 23, -24, 1.1);
    L.blk(m.orange, 5, 0.3, 3, s * 14, 0.1, 22);
  }
  return L.b;
}
