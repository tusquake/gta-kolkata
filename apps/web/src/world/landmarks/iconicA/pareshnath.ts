import type { LandmarkSite } from '../../landmarkTypes';
import type { Builder } from '../builder';
import type { GlowSet } from '../glow';
import { std } from '../builder';
import { Local } from './common';

/** Pareshnath Jain Temple: an ornate white temple crowned with many small spires, mosaic colours and a formal garden. */
export function buildPareshnath(glow: GlowSet, site: LandmarkSite): Builder {
  const L = new Local(site, glow);
  const { m } = L;
  const ivory = std(0xe8e3d4, 0.55);
  const crimson = std(0xc23a3a, 0.7);
  const teal = std(0x2f9d9a, 0.7);
  const royal = std(0x3b5bb5, 0.7);
  const mosaic = [crimson, teal, royal, m.gold];
  L.ground(m.lawn, 54, 64, 0, 0);
  L.ground(m.path, 8, 30, 0, 14, 0.14);
  L.ground(m.path, 30, 8, 0, -14, 0.14);
  L.compound(27, 32, {
    mat: ivory,
    board: ['পরেশনাথ জৈন মন্দির', 'Pareshnath Jain Temple'],
    gate: 10,
  });

  // Main shrine: plinth, ornate hall and a tall central spire ringed by smaller ones.
  const cz = -14;
  L.blk(m.grey, 26, 1, 26, 0, 0, cz, true);
  L.blk(ivory, 22, 1.2, 22, 0, 1, cz);
  L.blk(ivory, 16, 8, 16, 0, 2.2, cz, true);
  L.blk(crimson, 16.6, 0.5, 16.6, 0, 6, cz);
  L.blk(teal, 16.6, 0.5, 16.6, 0, 10, cz);
  L.blk(ivory, 12, 3.5, 12, 0, 10.2, cz);
  for (const f of [-1, 1])
    for (let i = -2; i <= 2; i++) {
      L.arch(mosaic[(i + 2) % 3]!, 1.6, 4, i * 3, 2.4, cz + f * 8.05);
      L.arch(mosaic[(i + 3) % 3]!, 1.6, 4, f * 8.05, 2.4, cz + i * 3, 'x');
    }
  L.shikhara(ivory, 4.2, 12, 0, 13.7, cz, 16);
  for (const [dx, dz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    L.dome(ivory, 2.6, dx * 6.6, 13.7, cz + dz * 6.6, 1.1);
    L.chhatri(ivory, crimson, dx * 9.5, 1.2, cz + dz * 9.5, 1);
    L.shikhara(ivory, 1.4, 4.5, dx * 6.2, 13.7, cz + dz * 6.2, 10);
  }
  // Front mandapa: porch with three small domes.
  L.blk(ivory, 12, 6.5, 8, 0, 0, 1, true);
  L.blk(crimson, 12.6, 0.5, 8.6, 0, 6.5, 1);
  L.pillars(ivory, 4, -4.5, 3, 5.5, 0, 6.5, 0.35);
  L.arch(m.win, 3, 4.4, 0, 0.3, 5.1);
  for (const dx of [-3.6, 0, 3.6]) {
    L.dome(mosaic[Math.abs(dx) > 1 ? 1 : 0]!, 2.1, dx, 7, 1, 1.1);
    L.ball(m.gold, 0.2, dx, 9.5, 1);
  }
  L.steps(m.grey, 8, 0, 9.5, 3, 0.25, 0.9);
  // Perimeter of small ornate pavilions (devkulikas) with tiny spires.
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const z = -26 + i * 8;
      L.blk(ivory, 4, 3.5, 4, s * 23, 0, z, true);
      L.shikhara(i % 2 ? crimson : teal, 1.3, 3, s * 23, 3.5, z, 8);
    }
  // Garden: pond with fountain, hedges, flower beds, trees.
  L.blk(ivory, 13, 0.5, 7, 0, 0, 20);
  L.ground(m.water, 12, 6, 0, 20, 0.55);
  L.col(ivory, 0.2, 0.4, 2.2, 0, 0.5, 20, 8);
  L.ball(mosaic[2]!, 0.4, 0, 3, 20);
  for (const s of [-1, 1]) {
    L.blk(m.leaf2, 8, 0.9, 1.2, s * 14, 0.1, 14);
    L.blk(mosaic[s > 0 ? 0 : 1]!, 5, 0.3, 4, s * 15, 0.1, 22);
    L.lampPost(s * 6, 26, 3.6);
    L.lampPost(s * 6, 8, 3.4);
    L.tree(s * 20, 18, 1.2, s > 0);
    L.tree(s * 20, 6, 1, true);
    L.palm(s * 17, -28, 1);
  }
  return L.b;
}
