import { DECO, SHOP_H as SHOP, STOREY as ST } from '../facade';
import {
  IRON,
  TRIM,
  WHITE,
  acBox,
  balcony,
  box,
  brickWall,
  col,
  decoPanel,
  flatRoof,
  gableRoof,
  lquad,
  panel,
  posterPanel,
  roofClutter,
  shopWall,
  sp,
  upperWall,
  wallAd,
  type Side,
} from './kit';
import { atlasCell } from '../facade';
import type { Archetype } from './types';
const SIDES: Side[] = ['front', 'back', 'left', 'right'];

/** Mid-rise apartment block: balcony grid, AC boxes, laundry lines, tanks on the roof. */
export const apartment: Archetype = {
  id: 'apartment',
  weight: 14,
  palette: [0xcfe0c8, 0xd7dde4, 0xf0e4c8, 0xe9c6b6, 0xdcdcd4, 0xbfd3cf],
  plan: (rng) => {
    const storeys = 5 + Math.floor(rng() * 4);
    return { w: 6.6 + rng() * 0.8, d: 6.6 + rng() * 0.6, storeys, h: SHOP + storeys * ST };
  },
  build(c) {
    if (c.r() < 0.6) shopWall(c, 'front');
    else upperWall(c, 'front', 0, SHOP);
    for (const s of ['back', 'left', 'right'] as Side[]) upperWall(c, s, 0, SHOP);
    for (const s of SIDES) upperWall(c, s, SHOP, c.h);
    if (c.full) {
      const bays = 2;
      for (let f = 1; f < c.storeys; f++) {
        const y = SHOP + (f - 1) * ST + 0.1;
        for (let b = 0; b < bays; b++) {
          const mid = ((b + 0.5) * c.w) / bays;
          const roll = c.r();
          if (roll < 0.55) {
            balcony(c, 'front', mid - 1.1, mid + 1.1, y, 1.0, true, roll < 0.18);
            if (roll > 0.4)
              decoPanel(
                c,
                'front',
                mid - 1.0,
                mid + 1.0,
                y + 0.3,
                y + 1.6,
                DECO.laundry,
                WHITE,
                0.95,
              );
          } else if (roll < 0.8) acBox(c, 'front', mid + (c.r() - 0.5), y + 1.5);
        }
        if (c.r() < 0.3) acBox(c, c.r() < 0.5 ? 'left' : 'right', 1.5 + c.r() * (c.d - 3), y + 1.5);
      }
      if (c.r() < 0.5)
        wallAd(c, c.r() < 0.5 ? 'left' : 'right', SHOP + 0.5 + Math.floor(c.r() * 2) * ST);
    }
    flatRoof(c, c.h, undefined, 0.9);
    roofClutter(c, c.h + 0.05, 2);
    if (c.full) {
      decoPanel(c, 'front', 0.6, c.w - 0.6, c.h + 0.1, c.h + 1.5, DECO.laundry, WHITE, -0.4);
      if (c.r() < 0.5)
        decoPanel(c, 'back', 0.6, c.w - 0.6, c.h + 0.1, c.h + 1.4, DECO.plants, WHITE, -0.5);
    }
  },
};

/** Godown / warehouse: brick walls, arched windows and doors, loading dock, tin gable roof. */
export const godown: Archetype = {
  id: 'godown',
  weight: 6,
  palette: [0xb98a6a, 0xc09070, 0xa97c5c, 0xc9a07e],
  plan: (rng) => ({ w: 7 + rng() * 0.4, d: 6.6 + rng() * 0.6, storeys: 2, h: 7 + rng() * 1.2 }),
  build(c) {
    const hx = c.w / 2;
    const hz = c.d / 2;
    for (const s of SIDES) brickWall(c, s, 0, c.h, c.tint);
    if (c.full) {
      const n = 3;
      const aw = c.w / n;
      for (let i = 0; i < n; i++) {
        panel(
          c,
          c.deco,
          'front',
          i * aw + aw * 0.25,
          i * aw + aw * 0.75,
          c.h - 3.2,
          c.h - 1.0,
          atlasCell(DECO.archWindow),
          col(0xe8dcc0),
          0.05,
        );
      }
      decoPanel(c, 'front', c.w / 2 - 1.4, c.w / 2 + 1.4, 0, 3.4, DECO.archDoor, WHITE, 0.06);
      box(c, c.upper, -hx, 0, hz, hx, 0.7, hz + 1.1, col(0x8f8a7e)); // loading dock
      for (let i = 0; i < 4; i++) {
        const sx = -hx + 0.5 + c.r() * (c.w - 1.4);
        box(c, c.upper, sx, 0.7, hz + 0.2, sx + 0.7, 1.2, hz + 0.8, col(0xd2b98c)); // sacks
      }
      const s2: Side = c.r() < 0.5 ? 'left' : 'right';
      posterPanel(
        c,
        s2,
        1.2,
        5.6,
        c.h - 4.2,
        c.h - 4.2 + (4.4 * 192) / 512,
        'ad',
        Math.floor(c.r() * 8),
        0.06,
        col(0xe0d6c2),
      );
    }
    gableRoof(c, c.h, 1.6, 0.35, DECO.tin, col(0xb6bcc0), c.tint);
    box(c, c.upper, -hx, c.h - 0.18, -hz, hx, c.h, hz, TRIM);
  },
};

/** Old single-screen cinema hall with a painted film hoarding and a lit marquee. */
export const cinema: Archetype = {
  id: 'cinema',
  weight: 2.5,
  palette: [0xf0cfa0, 0xe9b8b0, 0xc9d8e4, 0xf2e2a8],
  plan: (rng) => ({ w: 7 + rng() * 0.4, d: 7, storeys: 3, h: 11 + rng() * 2 }),
  build(c) {
    const hx = c.w / 2;
    const hz = c.d / 2;
    shopWall(c, 'front');
    for (const s of ['back', 'left', 'right'] as Side[]) upperWall(c, s, 0, SHOP);
    for (const s of SIDES) upperWall(c, s, SHOP, c.h);
    // Marquee canopy with the hall's name board on its face.
    box(c, c.upper, -hx + 0.3, SHOP + 0.1, hz, hx - 0.3, SHOP + 0.5, hz + 1.6, col(0xb53a2a));
    posterPanel(
      c,
      'front',
      0.6,
      c.w - 0.6,
      SHOP + 0.55,
      SHOP + 0.55 + ((c.w - 1.2) * 192) / 512,
      'hall',
      Math.floor(c.r() * 4),
      1.25 + 0.38,
    );
    // Three big hand-painted film posters on framed boards.
    const f0 = Math.floor(c.r() * 8);
    const pw = 2.0;
    const ph = 3.0;
    const gap = (c.w - 3 * pw) / 4;
    const y0 = c.h - ph - 1.4;
    box(c, c.upper, -hx + 0.1, y0 - 0.2, hz, hx - 0.1, y0 + ph + 0.2, hz + 0.1, col(0x2a2a2e));
    for (let i = 0; i < 3; i++) {
      const s0 = gap + i * (pw + gap);
      posterPanel(c, 'front', s0, s0 + pw, y0, y0 + ph, 'film', (f0 + i * 3) % 8, 0.13);
    }
    if (c.full) {
      if (c.r() < 0.7) wallAd(c, c.r() < 0.5 ? 'left' : 'right', SHOP + 1);
      acBox(c, 'left', 3, SHOP + 2.5);
    }
    flatRoof(c, c.h, undefined, 1.0);
    // Tall painted board above the roofline.
    box(c, c.upper, -hx + 0.8, c.h, hz - 0.5, hx - 0.8, c.h + 1.4, hz - 0.35, col(0x2a2a2e));
    roofClutter(c, c.h + 0.05, 1);
  },
};

/** Corner pharmacy / sweet-shop block with striped awnings on two sides. */
export const pharmacy: Archetype = {
  id: 'pharmacy-corner',
  weight: 8,
  palette: [0xefe2bd, 0xf2d58b, 0xdfe8d8, 0xe9c6c0, 0xd7e3ee],
  plan: (rng) => {
    const storeys = 2 + Math.floor(rng() * 3);
    return { w: 6 + rng(), d: 6 + rng(), storeys, h: SHOP + storeys * ST };
  },
  build(c) {
    shopWall(c, 'front');
    shopWall(c, 'right');
    upperWall(c, 'back', 0, SHOP);
    upperWall(c, 'left', 0, SHOP);
    for (const s of SIDES) upperWall(c, s, SHOP, c.h);
    const stripe = col([0xc0392b, 0x1d5fa8, 0x2e7d32, 0xf0b429][Math.floor(c.r() * 4)]!);
    const t = atlasCell(DECO.blueWhite);
    const uv: [number, number][] = [
      [t[0], t[1]],
      [t[2], t[1]],
      [t[2], t[3]],
      [t[0], t[3]],
    ];
    for (const side of ['front', 'right'] as Side[]) {
      const len = side === 'front' ? c.w : c.d;
      const [a0, a1] = sp(c, side, 0.2, 1.4);
      const [b0, b1] = sp(c, side, len - 0.2, 1.4);
      const [c0, c1] = sp(c, side, len - 0.2, 0);
      const [d0, d1] = sp(c, side, 0.2, 0);
      lquad(
        c,
        c.deco,
        [
          [a0, SHOP - 0.9, a1],
          [b0, SHOP - 0.9, b1],
          [c0, SHOP - 0.35, c1],
          [d0, SHOP - 0.35, d1],
        ],
        uv,
        stripe,
      );
    }
    if (c.full) {
      for (let f = 1; f < c.storeys; f++)
        if (c.r() < 0.6)
          balcony(c, 'front', 0.8, c.w - 0.8, SHOP + (f - 1) * ST + 0.1, 0.9, true, c.r() < 0.4);
      if (c.r() < 0.6) acBox(c, 'left', 2 + c.r() * (c.d - 4), SHOP + 1.5);
    }
    flatRoof(c, c.h, undefined, 0.75);
    // Rooftop hoarding on legs.
    const bw = Math.min(c.w - 1, 4.8);
    const bh = (bw * 192) / 512;
    box(c, c.upper, -bw / 2, c.h, c.d / 2 - 0.6, -bw / 2 + 0.1, c.h + 1.0, c.d / 2 - 0.5, IRON);
    box(c, c.upper, bw / 2 - 0.1, c.h, c.d / 2 - 0.6, bw / 2, c.h + 1.0, c.d / 2 - 0.5, IRON);
    box(
      c,
      c.upper,
      -bw / 2 - 0.1,
      c.h + 0.9,
      c.d / 2 - 0.62,
      bw / 2 + 0.1,
      c.h + 1.0 + bh + 0.1,
      c.d / 2 - 0.5,
      col(0x2a2a2e),
    );
    posterPanel(
      c,
      'front',
      c.w / 2 - bw / 2,
      c.w / 2 + bw / 2,
      c.h + 1.0,
      c.h + 1.0 + bh,
      'ad',
      Math.floor(c.r() * 8),
      -0.6 + 0.0,
    );
    roofClutter(c, c.h + 0.05, 1);
  },
};
