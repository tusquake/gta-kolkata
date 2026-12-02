import type { LandmarkSite } from '../../landmarkTypes';
import type { Builder } from '../builder';
import type { GlowSet } from '../glow';
import { std } from '../builder';
import { Local } from './common';

/** Shahid Minar: a tall tapering column on a stepped base with a domed top, in a small memorial garden. */
export function buildShahidMinar(glow: GlowSet, site: LandmarkSite): Builder {
  const L = new Local(site, glow);
  const { m } = L;
  const stone = std(0xd8d3c4, 0.55);
  const shaft = std(0xcbc5b4, 0.6);
  const beacon = glow.make(0xfff0c8, 0.5, 2.2);
  L.ground(m.lawn, 16, 24, 0, 0);
  L.ground(m.path, 4, 12, 0, 6, 0.14);
  // Three-tier stepped base.
  L.blk(m.grey, 13, 0.5, 13, 0, 0, 0, true);
  L.blk(stone, 11, 0.6, 11, 0, 0.5, 0);
  L.blk(stone, 9, 0.6, 9, 0, 1.1, 0);
  L.blk(stone, 7, 0.7, 7, 0, 1.7, 0);
  // Slim square column with a slight taper, four fluted ribs and two rings.
  const taper = (y0: number, h: number, rb: number, rt: number) => {
    const c = L.col(shaft, rt, rb, h, 0, y0, 0, 4);
    c.rotation.y = Math.PI / 4;
  };
  taper(2.4, 14, 2.6, 2.1);
  taper(16.4, 14, 2.1, 1.6);
  for (const [dx, dz] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ] as const) {
    L.blk(stone, dz ? 0.5 : 0.4, 28, dx ? 0.5 : 0.4, dx * 1.75, 2.4, dz * 1.75);
  }
  for (const y of [9, 20]) L.blk(stone, 4.3 - y * 0.03, 0.4, 4.3 - y * 0.03, 0, y, 0);
  // Capital and dome.
  L.blk(stone, 4, 0.8, 4, 0, 30.4, 0);
  L.col(stone, 1.7, 1.9, 1.2, 0, 31.2, 0, 16);
  L.dome(stone, 1.9, 0, 32.4, 0, 1.1);
  L.col(m.gold, 0.06, 0.06, 1.8, 0, 34.4, 0, 6);
  L.ball(beacon, 0.35, 0, 36.4, 0);
  // Low steps on the front and a small plaque board.
  L.steps(m.grey, 7, 0, 8.5, 2, 0.2, 0.8);
  L.board('শহিদ মিনার', 'Shahid Minar', 6.4, 1.6, 0, 1.4, 6.55, { bg: '#f4f1e8' });
  for (const sx of [-1, 1]) L.blk(stone, 0.3, 0.9, 0.3, sx * 2.8, 0.5, 6.55);
  L.lampPost(-6, 10, 3.2);
  L.lampPost(6, 10, 3.2);
  L.tree(-6.5, -9, 1, false);
  L.tree(6.5, -9, 1, true);
  return L.b;
}
