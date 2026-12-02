import type { LandmarkSite } from '../../landmarkTypes';
import type { Builder } from '../builder';
import type { GlowSet } from '../glow';
import { std } from '../builder';
import { Local } from './common';

/** Mother House: a modest white building with simple blue bordering (white sari, blue border), kept quiet and plain. */
export function buildMotherHouse(glow: GlowSet, site: LandmarkSite): Builder {
  const L = new Local(site, glow);
  const { m } = L;
  const white = std(0xebe9e1, 0.7);
  const blue = std(0x1f55a8, 0.7);
  L.ground(m.path, 34, 58, 0, 0);
  L.ground(m.lawn, 12, 22, -9, 14, 0.12);
  L.ground(m.lawn, 12, 22, 9, 14, 0.12);
  L.compound(17, 29, {
    mat: white,
    board: ['মাদার হাউস', 'Mother House', { bg: '#ffffff', fg: '#1f55a8' }],
    gate: 9,
  });
  // Blue band along the top of the boundary wall (the "border" of the sari).
  L.blk(blue, 34, 0.3, 0.9, 0, 2.1, -28.6);
  L.blk(blue, 0.9, 0.3, 54, -16.6, 2.1, 0);
  L.blk(blue, 0.9, 0.3, 54, 16.6, 2.1, 0);
  for (const s of [-1, 1]) L.blk(blue, 12.5, 0.3, 0.9, s * 10.75, 2.1, 28.6);

  // Two-storey plain block with a flat roof, blue-edged parapet and blue window frames.
  L.blk(white, 24, 8.4, 12, 0, 0, -10, true);
  L.blk(blue, 24.4, 0.5, 12.4, 0, 8.4, -10);
  L.blk(white, 24.4, 0.7, 12.4, 0, 8.9, -10);
  L.blk(blue, 24.4, 0.5, 0.3, 0, 7.4, -3.8);
  L.blk(blue, 24.4, 0.5, 0.3, 0, 0.9, -3.8);
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    for (const y of [1.8, 5]) {
      L.blk(blue, 1.5, 2.3, 0.2, i * 3.1, y, -3.9);
      L.blk(m.win, 1.2, 2, 0.2, i * 3.1, y + 0.15, -3.8);
    }
  }
  // Small gabled entrance porch with a blue-trimmed arch, steps and lamps.
  L.blk(white, 6, 4.4, 4, 0, 0, -2, true);
  L.gable(white, 7, 1.8, 4.2, 0, 4.4, -2);
  L.arch(blue, 3, 3.6, 0, 0.3, 0.05);
  L.arch(m.win, 2.4, 3.2, 0, 0.3, 0.07);
  L.steps(m.grey, 5, 0, 2.5, 2, 0.2, 0.8);
  // A slim bell-cote on the roof, plain and modest.
  L.blk(white, 1.6, 2.4, 1.2, 0, 9.6, -10);
  L.arch(m.dark, 0.9, 1.5, 0, 9.8, -9.35);
  L.pyramid(blue, 1, 1, 0, 12, -10);
  // Courtyard: potted plants, a bench and a tree or two.
  for (let i = 0; i < 5; i++) {
    L.col(m.terra, 0.3, 0.22, 0.5, -7 + i * 3.5, 0.1, 5);
    L.ball(m.leaf2, 0.4, -7 + i * 3.5, 0.9, 5);
  }
  for (const s of [-1, 1]) {
    L.lampPost(s * 5.5, 24, 3.4);
    L.tree(s * 12, 20, 1.1, s > 0);
    L.tree(s * 12.5, -24, 1, true);
    L.palm(s * 12.5, 8, 0.9);
  }
  return L.b;
}
