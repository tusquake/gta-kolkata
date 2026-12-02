import type { LandmarkSite } from '../../landmarkTypes';
import type { Builder } from '../builder';
import type { GlowSet } from '../glow';
import { std } from '../builder';
import { Local } from './common';

/** Kalighat Temple: orange-terracotta Bengal-style temple (curved chala roof, spire), nat-mandir and marigold garlands. */
export function buildKalighat(glow: GlowSet, site: LandmarkSite): Builder {
  const L = new Local(site, glow);
  const { m } = L;
  const orange = std(0xe2802c, 0.8);
  const terra = std(0xc2602f, 0.85);
  const trim = std(0xf2e8d0, 0.8);
  const marigold = glow.make(0xffa21a, 0.8, 1.7);
  L.ground(m.path, 34, 58, 0, 0);
  L.ground(m.sand, 24, 36, 0, -6, 0.12);
  L.compound(17, 29, { mat: terra, board: ['কালীঘাট মন্দির', 'Kalighat Temple'], gate: 9 });

  // Sanctum: square plinth, walls, then a curved do-chala roof topped by a spire.
  const cz = -12;
  L.blk(m.grey, 18, 1, 18, 0, 0, cz, true);
  L.blk(orange, 14, 8, 14, 0, 1, cz, true);
  L.blk(trim, 15, 0.6, 15, 0, 9, cz);
  for (const s of [-1, 1]) {
    // Concave, flared eaves: three slabs per side forming a curved roof profile.
    const pts: [number, number][] = [
      [8.6, 9.6],
      [7.4, 9.9],
      [5.4, 11.5],
      [2.8, 14],
      [0, 16.2],
    ];
    for (let i = 0; i < pts.length - 1; i++)
      L.slab(terra, s * pts[i]![0], pts[i]![1], s * pts[i + 1]![0], pts[i + 1]![1], 15.5, cz);
  }
  L.blk(terra, 0.8, 0.6, 15.5, 0, 16.2, cz); // curved ridge cap
  for (const s of [-1, 1]) L.blk(terra, 15.5, 0.3, 0.3, 0, 9.65, cz + s * 7.8);
  L.shikhara(orange, 3, 7.5, 0, 16.6, cz, 12);
  for (let i = -1; i <= 1; i += 2) L.arch(m.win, 2.2, 5, i * 3.5, 1.2, cz + 7.1);
  L.arch(m.dark, 2.6, 5.6, 0, 1.2, cz + 7.12);
  L.steps(m.grey, 6, 0, cz + 10, 3, 0.25, 0.9);

  // Nat-mandir: open pillared hall with a flat roof and curved parapet.
  const nz = 12;
  L.blk(m.grey, 22, 0.7, 12, 0, 0, nz);
  L.pillars(trim, 6, -8, 3.2, nz + 5, 0.7, 4.6, 0.4, true);
  L.pillars(trim, 6, -8, 3.2, nz - 5, 0.7, 4.6, 0.4, true);
  L.blk(orange, 23, 0.9, 13, 0, 5.3, nz);
  L.blk(trim, 23, 0.5, 13, 0, 6.2, nz);
  for (let i = 0; i < 7; i++) L.blk(orange, 0.9, 1.1, 0.9, -9 + i * 3, 6.7, nz + 6);
  L.steps(m.grey, 8, 0, nz + 7.5, 2, 0.25, 0.9);
  // Garlands of marigold along the front of the nat-mandir and around the sanctum.
  for (let i = 0; i < 14; i++)
    L.ball(marigold, 0.3, -9.5 + i * 1.46, 4.9 - Math.sin((i / 13) * Math.PI) * 0.7, nz + 6.6);
  for (let i = 0; i < 9; i++)
    L.ball(marigold, 0.3, -5 + i * 1.25, 8.6 - Math.sin((i / 8) * Math.PI) * 0.8, cz + 8.1);
  // Small shrine, bell post, tulsi stand and lamps.
  L.blk(trim, 4, 3.2, 4, -12, 0, -18, true);
  L.shikhara(orange, 1.4, 3.2, -12, 3.2, -18, 8);
  L.col(m.dark, 0.1, 0.1, 3.2, 12, 0, -2, 6);
  L.ball(m.gold, 0.5, 12, 3, -2);
  for (const s of [-1, 1]) {
    L.lampPost(s * 6, 23, 3.4);
    L.tree(s * 14, 22, 1, s > 0);
    L.tree(s * 14, -24, 1, true);
  }
  return L.b;
}
