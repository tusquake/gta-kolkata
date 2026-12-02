import type { LandmarkSite } from '../../landmarkTypes';
import type { Builder } from '../builder';
import type { GlowSet } from '../glow';
import { Local } from './common';

/** Birla Planetarium: a great white dome on a stupa-like drum, with a pillared porch and a star-lit pond. */
export function buildBirla(glow: GlowSet, site: LandmarkSite): Builder {
  const L = new Local(site, glow);
  const { m } = L;
  const stupa = glow.make(0xfff1c0, 0.6, 1.8);
  L.ground(m.lawn, 44, 64, 0, 0);
  L.ground(m.path, 8, 40, 0, 12, 0.14);
  L.compound(22, 32, { mat: m.cream, board: ['বিড়লা প্ল্যানেটোরিয়াম', 'Birla Planetarium'] });

  // Stepped plinth, drum and the big dome.
  L.blk(m.grey, 30, 1, 30, 0, 0, -6, true);
  L.blk(m.white, 27, 1, 27, 0, 1, -6);
  L.col(m.white, 11.5, 12, 8, 0, 2, -6, 32);
  L.b.boxes.push({ x: site.x, y: 6, z: site.z - 6, hx: 11.5, hy: 5, hz: 11.5 });
  L.col(stupa, 12.1, 12.1, 0.8, 0, 7.5, -6, 32); // glowing band
  L.col(m.grey, 12.4, 12.4, 0.5, 0, 10, -6, 32);
  L.dome(m.white, 11.5, 0, 10.5, -6, 0.85);
  // Pilasters round the drum.
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    L.blk(m.cream, 0.7, 5.5, 0.7, Math.sin(a) * 11.9, 2.3, -6 + Math.cos(a) * 11.9);
  }
  // Stupa crown: harmika, mast and three umbrella discs.
  L.blk(m.white, 2.2, 1.4, 2.2, 0, 19.1, -6);
  L.col(m.cream, 0.25, 0.3, 4, 0, 20.5, -6, 8);
  for (let i = 0; i < 3; i++)
    L.col(m.white, 1.5 - i * 0.4, 1.7 - i * 0.4, 0.3, 0, 21 + i * 1.1, -6, 14);
  L.ball(m.gold, 0.3, 0, 25, -6);

  // Entrance porch with columns and steps, flanked by low wings with lit slit windows.
  L.blk(m.white, 14, 5.5, 8, 0, 0, 12, false);
  L.b.boxes.push({ x: site.x, y: 2.75, z: site.z + 12, hx: 7, hy: 2.75, hz: 4 });
  L.blk(m.cream, 15, 0.8, 9, 0, 5.5, 12);
  L.pillars(m.white, 4, -4.5, 3, 16.5, 0, 5.5, 0.4);
  L.arch(m.win, 3, 3.6, 0, 0.1, 16.1);
  L.steps(m.grey, 9, 0, 21, 3, 0.25, 0.9);
  for (const s of [-1, 1]) {
    L.blk(m.white, 8, 5, 16, s * 17, 0, 4, true);
    for (let i = 0; i < 4; i++) L.blk(m.win, 0.9, 2.4, 0.2, s * 17 + (i - 1.5) * 1.7, 1.6, 12.1);
    L.blk(m.cream, 8.6, 0.5, 16.6, s * 17, 5, 4);
  }
  // Pond with a low rim and garden.
  L.ground(m.water, 9, 5, 0, 25.5, 0.18);
  for (const s of [-1, 1]) {
    L.lampPost(s * 6, 22, 3.6);
    L.lampPost(s * 6, 8, 3.6);
    L.tree(s * 17, 22, 1.1, s > 0);
    L.palm(s * 18, -22, 1);
    L.tree(s * 18, -14, 1, s < 0);
  }
  return L.b;
}
