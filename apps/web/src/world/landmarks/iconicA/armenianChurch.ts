import type { LandmarkSite } from '../../landmarkTypes';
import type { Builder } from '../builder';
import type { GlowSet } from '../glow';
import { std } from '../builder';
import { Local } from './common';

/** Armenian Church: a white church with a drum dome, small domes and a bell tower in a walled courtyard. */
export function buildArmenianChurch(glow: GlowSet, site: LandmarkSite): Builder {
  const L = new Local(site, glow);
  const { m } = L;
  const stone = std(0xe6e1d3, 0.65);
  const slate = std(0x6a6f78, 0.8);
  const grave = std(0xc9c4b6, 0.9);
  L.ground(m.path, 34, 58, 0, 0);
  L.ground(m.lawn, 11, 24, -9, 12, 0.12);
  L.ground(m.lawn, 11, 24, 9, 12, 0.12);
  L.compound(17, 29, { mat: stone, board: ['আর্মেনিয়ান চার্চ', 'Armenian Church'], gate: 9 });

  // Nave with a gabled roof and arched windows; apse behind.
  L.blk(m.grey, 16, 0.8, 26, 0, 0, -10, true);
  L.blk(stone, 14, 8, 24, 0, 0.8, -10, true);
  L.gable(slate, 15, 3.4, 24, 0, 8.8, -10);
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) L.arch(m.win, 1.3, 4, s * 7.05, 2.6, -17 + i * 5.2, 'x');
  L.col(stone, 3.6, 3.6, 8, 0, 0.8, -23.5, 16, true);
  L.dome(slate, 3.7, 0, 8.8, -23.5, 0.9);
  // Central dome on a drum with a gold cross-less finial, and two side domes.
  L.col(stone, 3.8, 4, 3.4, 0, 12.2, -8, 20);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    L.blk(m.win, 0.7, 2, 0.2, Math.sin(a) * 3.9, 12.8, -8 + Math.cos(a) * 3.9).rotation.y = a;
  }
  L.dome(stone, 3.9, 0, 15.6, -8, 1.15);
  L.ball(m.gold, 0.35, 0, 20.4, -8);
  L.col(m.gold, 0.07, 0.07, 1.4, 0, 19.2, -8, 6);
  for (const s of [-1, 1]) {
    L.col(stone, 1.5, 1.6, 2, s * 4.5, 12.2, -16, 12);
    L.dome(slate, 1.6, s * 4.5, 14.2, -16, 1);
  }
  // Bell tower at the front: three stages, an arcaded belfry and a little dome.
  L.blk(stone, 8, 11, 8, 0, 0, 6, true);
  L.blk(m.grey, 8.6, 0.5, 8.6, 0, 11, 6);
  for (const [dx, dz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const)
    L.col(stone, 0.35, 0.35, 4, dx * 3, 11.5, 6 + dz * 3, 8);
  L.blk(stone, 7.4, 0.6, 7.4, 0, 15.5, 6);
  L.col(m.gold, 0.5, 0.7, 1, 0, 11.8, 6, 10);
  L.dome(slate, 4.2, 0, 16.1, 6, 0.9);
  L.ball(m.gold, 0.3, 0, 19.8, 6);
  L.arch(m.win, 2.4, 5, 0, 0.8, 10.05);
  L.arch(m.win, 1.4, 3.4, 0, 6.5, 10.05);
  L.steps(m.grey, 6, 0, 13, 3, 0.25, 0.9);
  // Courtyard: low headstones, lamps, trees.
  for (let i = 0; i < 5; i++)
    for (const s of [-1, 1])
      L.blk(grave, 0.8, 0.9 + (i % 2) * 0.3, 0.25, s * (11 + (i % 2)), 0.1, -4 + i * 3.4);
  for (const s of [-1, 1]) {
    L.lampPost(s * 5.5, 25, 3.4);
    L.tree(s * 12, 22, 1.1, s > 0);
    L.palm(s * 12.5, 2, 0.9);
    L.tree(s * 12, -25, 1, true);
  }
  return L.b;
}
