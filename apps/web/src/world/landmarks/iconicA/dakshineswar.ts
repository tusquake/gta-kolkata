import type { LandmarkSite } from '../../landmarkTypes';
import type { Builder } from '../builder';
import type { GlowSet } from '../glow';
import { std } from '../builder';
import { Local } from './common';

/** Dakshineswar Kali Temple: the tiered nine-spired (navaratna) temple, nat-mandir and a row of shrines. */
export function buildDakshineswar(glow: GlowSet, site: LandmarkSite): Builder {
  const L = new Local(site, glow);
  const { m } = L;
  const rose = std(0xc4583c, 0.8);
  const roseDark = std(0xa8452d, 0.85);
  const trim = std(0xf1e6cf, 0.8);
  const saffron = std(0xe8832a, 0.8);
  L.ground(m.path, 60, 64, 0, 0);
  L.ground(m.sand, 38, 40, 0, -4, 0.12);
  L.compound(30, 32, {
    mat: trim,
    h: 2.6,
    board: ['দক্ষিণেশ্বর কালী মন্দির', 'Dakshineswar Kali Temple'],
    boardH: 2.6,
  });

  // Main temple: stepped plinth, then three receding storeys with nine spires.
  const cz = -12;
  L.blk(m.grey, 26, 1.2, 26, 0, 0, cz, true);
  L.blk(trim, 24, 1.2, 24, 0, 1.2, cz);
  L.blk(rose, 20, 9, 20, 0, 2.4, cz, true);
  L.blk(trim, 21.4, 0.8, 21.4, 0, 11.4, cz); // balcony slab
  L.blk(rose, 15, 6.5, 15, 0, 12.2, cz, true);
  L.blk(trim, 16.2, 0.7, 16.2, 0, 18.7, cz);
  L.blk(roseDark, 10, 5.5, 10, 0, 19.4, cz);
  L.blk(trim, 11, 0.6, 11, 0, 24.9, cz);
  // Arched openings on the four faces of the lowest storey and a glowing sanctum door.
  for (const f of [-1, 1]) {
    for (let i = -2; i <= 2; i++) {
      L.arch(i === 0 && f === 1 ? m.win : m.dark, 2.2, 5, i * 3.6, 3, cz + f * 10.1);
      L.arch(m.dark, 2.2, 5, f * 10.1, 3, cz + i * 3.6, 'x');
    }
  }
  for (let i = -1; i <= 1; i++)
    for (const f of [-1, 1]) L.arch(m.dark, 1.6, 3.6, i * 4.4, 13, cz + f * 7.6);
  // Nine spires: four on the first roof, four on the second, one crowning.
  for (const [dx, dz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    L.shikhara(roseDark, 2.1, 6.5, dx * 7.4, 12.2 + 6.5, cz + dz * 7.4, 12);
    L.shikhara(rose, 1.7, 5.5, dx * 3.9, 25.5, cz + dz * 3.9, 12);
  }
  L.shikhara(saffron, 3, 8.5, 0, 25.5, cz, 14);

  // Nat-mandir: a pillared hall with a gabled roof before the temple.
  const nz = 10;
  L.blk(m.grey, 20, 0.8, 11, 0, 0, nz);
  L.pillars(trim, 6, -8, 3.2, nz + 4.5, 0.8, 4.2, 0.4, true);
  L.pillars(trim, 6, -8, 3.2, nz - 4.5, 0.8, 4.2, 0.4, true);
  L.blk(trim, 21, 0.6, 12, 0, 5, nz);
  L.gable(saffron, 22, 3.4, 12.4, 0, 5.6, nz);
  L.steps(m.grey, 8, 0, nz + 6, 2, 0.25, 0.9);

  // Row of small Shiva shrines on both sides, each with a little spire.
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const z = -24 + i * 6;
      L.blk(trim, 5, 4, 5, s * 25.5, 0, z, true);
      L.blk(m.dark, 1.6, 2.4, 0.15, s * 25.5 - s * 2.55, 0.4, z);
      L.shikhara(rose, 1.2, 3, s * 25.5, 4, z, 8);
    }
  for (const s of [-1, 1]) {
    L.lampPost(s * 6, 24, 3.8);
    L.lampPost(s * 11, 2, 3.4);
    L.palm(s * 17, 26, 1.1);
    L.tree(s * 19, 18, 1.2, s > 0);
  }
  return L.b;
}
