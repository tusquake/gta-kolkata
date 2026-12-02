import type { LandmarkSite } from '../../landmarkTypes';
import type { Builder } from '../builder';
import type { GlowSet } from '../glow';
import { Local } from './common';

/** St. Paul's Cathedral: Indo-Gothic nave and transepts, a tall square tower with spire, lit lancet windows. */
export function buildStPauls(glow: GlowSet, site: LandmarkSite): Builder {
  const L = new Local(site, glow);
  const { m } = L;
  const stone = m.cream;
  const roof = m.grey;
  L.ground(m.lawn, 44, 58, 0, 0);
  L.ground(m.path, 6, 30, 0, 14, 0.14);
  L.compound(22, 29, { mat: m.white, board: ['সেন্ট পলস ক্যাথিড্রাল', "St. Paul's Cathedral"] });

  // Nave (z -24..8) with lower aisles, transepts and a chancel.
  L.blk(stone, 14, 11, 32, 0, 0, -8, true);
  L.gable(roof, 15, 4, 32, 0, 11, -8);
  for (const s of [-1, 1]) {
    L.blk(stone, 6, 6, 30, s * 10, 0, -8, true);
    L.gable(roof, 6.6, 2, 30, s * 10, 6, -8);
    for (let i = 0; i < 6; i++) {
      L.blk(stone, 0.9, 7, 1.2, s * 13.3, 0, -20 + i * 5); // buttresses
      L.arch(m.win, 1.4, 4, s * 13.05, 1.3, -22 + i * 5 + 2.5, 'x');
    }
  }
  L.blk(stone, 34, 10, 9, 0, 0, -9, true); // transept
  L.gable(roof, 9.6, 3.5, 34, 0, 10, -9).rotation.y = Math.PI / 2;
  L.blk(stone, 8, 9, 5, 0, 0, -26 + 2, true); // chancel
  L.gable(roof, 8.6, 3, 5, 0, 9, -24);
  L.arch(m.win, 2, 5.5, 0, 3, -26.4); // great east window

  // West tower at the front: four stages, battlements, pinnacles and a slim spire.
  L.blk(stone, 10, 18, 10, 0, 0, 14, true);
  L.blk(stone, 8.4, 7, 8.4, 0, 18, 14);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      L.blk(stone, 1.3, 3, 1.3, sx * 4.4, 25, 14 + sz * 4.4);
      L.pyramid(stone, 0.8, 2.2, sx * 4.4, 28, 14 + sz * 4.4);
    }
  L.pyramid(roof, 4.6, 17, 0, 25, 14);
  L.ball(m.gold, 0.35, 0, 43, 14);
  L.arch(m.win, 2.2, 5, 0, 20, 18.4);
  L.arch(m.win, 2.2, 5, 0, 1.2, 19.05); // west door
  L.arch(m.win, 1.6, 4.5, -3.2, 6, 19.05);
  L.arch(m.win, 1.6, 4.5, 3.2, 6, 19.05);
  L.steps(m.grey, 8, 0, 23, 3, 0.25, 1);

  // Churchyard: lamps, trees, graves kept low.
  for (const s of [-1, 1]) {
    L.lampPost(s * 5.5, 25, 3.4);
    L.tree(s * 17, 20, 1.2, s > 0);
    L.tree(s * 17, 6, 1.1);
    L.palm(s * 18, -14, 1);
    L.tree(s * 14, -25, 1, true);
  }
  return L.b;
}
