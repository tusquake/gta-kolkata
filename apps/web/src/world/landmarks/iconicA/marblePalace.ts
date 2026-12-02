import type { LandmarkSite } from '../../landmarkTypes';
import type { Builder } from '../builder';
import type { GlowSet } from '../glow';
import { Local } from './common';

/** Marble Palace: a white neoclassical mansion with a colonnaded portico, wings and a fountain courtyard. */
export function buildMarblePalace(glow: GlowSet, site: LandmarkSite): Builder {
  const L = new Local(site, glow);
  const { m } = L;
  const iron = m.dark;
  L.ground(m.path, 42, 58, 0, 0);
  L.ground(m.lawn, 12, 26, -12, 12, 0.12);
  L.ground(m.lawn, 12, 26, 12, 12, 0.12);
  L.compound(21, 29, { mat: m.white, board: ['মার্বেল প্যালেস', 'Marble Palace'] });
  // Cast-iron railing hint along the front wall.
  for (let i = -9; i <= 9; i++) if (Math.abs(i) > 5) L.blk(iron, 0.15, 1.4, 0.15, i * 2, 2.4, 28.6);

  // Main two-storey block, base and cornice.
  L.blk(m.cream, 30, 1.2, 18, 0, 0, -8, true);
  L.blk(m.white, 28, 12, 16, 0, 1.2, -8, true);
  L.blk(m.cream, 29, 0.8, 17, 0, 13.2, -8);
  L.blk(m.white, 28, 0.8, 16, 0, 14, -8);
  for (let i = -6; i <= 6; i++) L.blk(m.white, 0.9, 1, 0.9, i * 2.2, 14.8, 0.2); // balustrade
  // First-floor and ground-floor windows, lit.
  for (let i = -5; i <= 5; i++) {
    if (Math.abs(i) <= 2) continue;
    L.arch(m.win, 1.4, 3.2, i * 2.4, 2.2, 0.2);
    L.arch(m.win, 1.4, 3.2, i * 2.4, 7.5, 0.2);
  }
  // Portico: six tall columns, entablature and pediment.
  L.blk(m.cream, 14, 1, 7, 0, 0, 4.5);
  L.pillars(m.white, 6, -5.5, 2.2, 7, 1, 11, 0.55);
  L.blk(m.white, 15, 1.2, 8, 0, 12, 4.5);
  L.gable(m.white, 15, 3, 8, 0, 13.2, 4.5);
  L.arch(m.win, 3, 5, 0, 1.2, 0.25);
  L.steps(m.grey, 9, 0, 11, 4, 0.3, 1);
  // Side wings with their own pilasters and hipped roofs.
  for (const s of [-1, 1]) {
    L.blk(m.white, 8, 9, 14, s * 16, 0, -6, true);
    L.pyramid(m.cream, 4.2, 2.2, s * 16, 9, -6, 7.2);
    for (let i = 0; i < 3; i++) L.arch(m.win, 1.2, 3, s * 16 + 0, 2.5, -10 + i * 4.5 + 2, 'z');
    L.pillars(m.white, 2, s * 16 - 2.5, 5, 1.5, 0, 6, 0.3);
  }
  // Central dome-less pediment finial and a fountain in the courtyard.
  L.col(m.white, 2.4, 2.6, 0.6, 0, 0, 18, 20);
  L.ground(m.water, 4.6, 4.6, 0, 18, 0.5);
  L.col(m.white, 0.3, 0.5, 2.2, 0, 0.5, 18, 8);
  L.ball(m.white, 0.55, 0, 2.9, 18);
  for (const s of [-1, 1]) {
    L.lampPost(s * 6, 24, 3.8);
    L.tree(s * 16, 20, 1.1, s > 0);
    L.palm(s * 18, 8, 1);
    L.tree(s * 16, -24, 1.1, true);
    L.tree(s * 6, -22, 1);
  }
  return L.b;
}
