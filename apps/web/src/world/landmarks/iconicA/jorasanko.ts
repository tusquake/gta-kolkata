import type { LandmarkSite } from '../../landmarkTypes';
import type { Builder } from '../builder';
import type { GlowSet } from '../glow';
import { std } from '../builder';
import { Local } from './common';

/** Jorasanko Thakurbari: a red-brick courtyard mansion with two storeys of arched verandahs. */
export function buildJorasanko(glow: GlowSet, site: LandmarkSite): Builder {
  const L = new Local(site, glow);
  const { m } = L;
  const trim = std(0xece4d0, 0.8);
  const shutter = std(0x3f6a4a, 0.8);
  L.ground(m.path, 40, 58, 0, 0);
  L.ground(m.sand, 18, 20, 0, 0, 0.12);
  L.compound(20, 29, { mat: m.brick, board: ['জোড়াসাঁকো ঠাকুরবাড়ি', 'Jorasanko Thakurbari'] });

  // U-shaped block around an inner courtyard that opens to the south.
  L.blk(m.brick, 36, 11, 10, 0, 0, -22, true); // north range
  for (const s of [-1, 1]) L.blk(m.brick, 10, 11, 30, s * 13, 0, -7, true); // east/west ranges
  L.blk(trim, 37, 0.5, 11, 0, 11, -22);
  for (const s of [-1, 1]) L.blk(trim, 11, 0.5, 31, s * 13, 11, -7);
  L.blk(m.brick, 36, 1, 0.6, 0, 11.5, -17.2); // parapet strip (north range, courtyard side)
  // Arched verandahs facing the courtyard, ground and first floor.
  for (let f = 0; f < 2; f++) {
    const y0 = 0.6 + f * 5.2;
    for (let i = 0; i < 5; i++) {
      const x = -8 + i * 4;
      L.arch(m.dark, 2.4, 3.8, x, y0, -16.85);
      L.pillars(trim, 1, x + 2, 0, -16.6, y0, 4, 0.3);
      L.blk(shutter, 0.15, 3.0, 0.15, x, y0 + 0.4, -16.7);
    }
    L.blk(trim, 34, 0.35, 1.4, 0, y0 + 4.5, -16.5); // balcony slab
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const z = -13 + i * 5.6;
        L.arch(m.win, 2.2, 3.6, s * 7.85, y0, z, 'x');
        L.blk(trim, 0.35, 0.35, 5.2, s * 8.1, y0 + 4.5, z + 0.1 - 0.1);
      }
  }
  // Roof terrace chhatris, front pediment-like entrance block on the east/west wings.
  L.chhatri(trim, m.brick, 0, 12, -22, 1.4);
  for (const s of [-1, 1]) {
    L.chhatri(trim, m.brick, s * 13, 12, 5, 1);
    for (let i = 0; i < 3; i++) L.blk(m.win, 1.1, 2, 0.15, s * 13 + (i - 1) * 2.8, 4, 8.05);
  }
  // Courtyard well-head and tulsi platform, trees.
  L.col(trim, 1.2, 1.4, 0.9, 0, 0.1, -6, 10);
  for (const s of [-1, 1]) {
    L.lampPost(s * 6, 24, 3.6);
    L.tree(s * 15, 20, 1.2, s > 0);
    L.tree(s * 15, 12, 1, true);
    L.palm(s * 17, 24, 0.9);
  }
  return L.b;
}
