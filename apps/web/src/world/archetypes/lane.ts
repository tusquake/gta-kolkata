import { DECO, SHOP_H as SHOP, STOREY as ST } from '../facade';
import {
  TRIM,
  WHITE,
  acBox,
  balcony,
  box,
  col,
  decoPanel,
  flatRoof,
  gableRoof,
  lquad,
  ltri,
  roofClutter,
  shopWall,
  sp,
  upperWall,
  wallBox,
  DECO_PLAIN,
  type Side,
} from './kit';
import { atlasCell } from '../facade';
import type { Archetype } from './types';
const SIDES: Side[] = ['front', 'back', 'left', 'right'];

/** North-Kolkata lane house: sloped red-tile roof, jharokha-style balconies, arched door. */
export const laneHouse: Archetype = {
  id: 'lane-house',
  weight: 14,
  palette: [0xd9b48f, 0xe3b9a6, 0xe6c98a, 0xb7cdbf, 0xd8a58f, 0xe8d6a8],
  plan: (rng) => {
    const storeys = 2 + (rng() < 0.4 ? 1 : 0);
    return { w: 5.4 + rng(), d: 5.8 + rng() * 1.2, storeys, h: SHOP + storeys * ST - 0.6 };
  },
  build(c) {
    const hz = c.d / 2;
    const shop = c.r() < 0.5;
    if (shop) shopWall(c, 'front');
    else {
      upperWall(c, 'front', 0, SHOP);
      decoPanel(c, 'front', c.w / 2 - 0.9, c.w / 2 + 0.9, 0, 2.9, DECO.archDoor, WHITE, 0.05);
      box(
        c,
        c.upper,
        c.w / 2 - 1.2 - c.w / 2,
        0,
        hz,
        c.w / 2 + 1.2 - c.w / 2,
        0.22,
        hz + 0.5,
        TRIM,
      ); // step
    }
    for (const s of ['back', 'left', 'right'] as Side[]) upperWall(c, s, 0, SHOP);
    for (const s of SIDES) upperWall(c, s, SHOP, c.h);
    // Jharokha: projecting wooden-lattice bay with its own little tiled roof.
    const wood = col(0x6a4426);
    const s0 = c.w / 2 - 1.1;
    const s1 = c.w / 2 + 1.1;
    for (let f = 1; f < c.storeys; f++) {
      const y = SHOP + (f - 1) * ST + 0.35;
      wallBox(c, c.upper, 'front', s0, s1, 0, 0.8, y, y + 0.15, wood);
      if (c.full) {
        decoPanel(c, 'front', s0, s1, y + 0.15, y + 2.3, DECO.lattice, WHITE, 0.81);
        const [ax, az] = sp(c, 'front', s0 - 0.1, 0.9);
        const [bx, bz] = sp(c, 'front', s1 + 0.1, 0.9);
        const [cx, cz] = sp(c, 'front', s1 + 0.1, 0);
        const [dx, dz] = sp(c, 'front', s0 - 0.1, 0);
        const t = atlasCell(DECO.tile);
        lquad(
          c,
          c.deco,
          [
            [ax, y + 2.3, az],
            [bx, y + 2.3, bz],
            [cx, y + 2.75, cz],
            [dx, y + 2.75, dz],
          ],
          [
            [t[0], t[1]],
            [t[2], t[1]],
            [t[2], t[3]],
            [t[0], t[3]],
          ],
          col(0xc8704a),
        );
        // Side cheeks of the bay.
        wallBox(c, c.upper, 'front', s0, s0 + 0.05, 0, 0.8, y + 0.15, y + 2.3, wood);
        wallBox(c, c.upper, 'front', s1 - 0.05, s1, 0, 0.8, y + 0.15, y + 2.3, wood);
        if (c.r() < 0.6) balcony(c, 'front', 0.15, s0 - 0.3, y - 0.2, 0.6, true, c.r() < 0.5);
        if (c.r() < 0.6) balcony(c, 'front', s1 + 0.3, c.w - 0.15, y - 0.2, 0.6, true, c.r() < 0.5);
        if (c.r() < 0.3) acBox(c, 'left', 1.5 + c.r() * (c.d - 3), y + 1.0);
      }
    }
    // Pitched red-tile roof, ridge across the front, deep eaves.
    gableRoof(c, c.h, 1.5 + c.r() * 0.7, 0.45, DECO.tile, col(0xd08a60));
    box(c, c.upper, -c.w / 2, c.h - 0.2, -hz, c.w / 2, c.h, hz, TRIM);
    if (c.full && c.r() < 0.6) {
      const p = c.f.pt(c.w * 0.25, c.h + 0.5, 0);
      c.upper.cylinder(p[0], p[1], p[2], 0.35, 0.8, 6, col(0xa89a86)); // chimney-like water pot
    }
  },
};

/** Row house: continuous balcony with iron-lace railings and potted plants. */
export const rowhouse: Archetype = {
  id: 'rowhouse',
  weight: 12,
  palette: [0xe9ddc0, 0xd3dfc8, 0xe9c6c0, 0xc9d6e0, 0xf0d8a0, 0xe3b9a6],
  plan: (rng) => {
    const storeys = 2 + (rng() < 0.45 ? 1 : 0);
    return { w: 5.4 + rng() * 0.8, d: 6 + rng(), storeys, h: SHOP + storeys * ST };
  },
  build(c) {
    const hz = c.d / 2;
    if (c.r() < 0.4) shopWall(c, 'front');
    else {
      upperWall(c, 'front', 0, SHOP);
      decoPanel(c, 'front', 0.6, 1.9, 0, 2.7, DECO.archDoor, WHITE, 0.05);
      if (c.full) decoPanel(c, 'front', c.w - 2.4, c.w - 0.4, 0, 1.0, DECO.plants, WHITE, 0.35);
    }
    for (const s of ['back', 'left', 'right'] as Side[]) upperWall(c, s, 0, SHOP);
    for (const s of SIDES) upperWall(c, s, SHOP, c.h);
    for (let f = 1; f < c.storeys; f++) {
      const y = SHOP + (f - 1) * ST + 0.1;
      balcony(c, 'front', 0.2, c.w - 0.2, y, 1.1, true, true);
      if (c.full && c.r() < 0.4)
        decoPanel(c, 'front', 0.5, c.w - 0.5, y + 0.4, y + 1.5, DECO.laundry, WHITE, 0.3);
    }
    flatRoof(c, c.h, undefined, 0.7);
    // Ornamental arched gable over the front parapet.
    const t = DECO_PLAIN;
    ltri(
      c,
      c.upper,
      [-c.w / 2 + 0.6, c.h + 0.7, hz - 0.14],
      [c.w / 2 - 0.6, c.h + 0.7, hz - 0.14],
      [0, c.h + 2.0, hz - 0.14],
      [t, t, t],
      c.tint,
    );
    roofClutter(c, c.h + 0.05, 1);
  },
};

/** Small neighbourhood shrine: whitewashed plinth, vermilion walls, tiered roof, marigolds. */
export const shrine: Archetype = {
  id: 'shrine',
  weight: 4,
  palette: [0xf2ece0, 0xf0e4d0],
  plan: (rng) => {
    const w = 3.2 + rng() * 1.2;
    return { w, d: w, storeys: 1, h: 4.2 + rng() * 1.2 };
  },
  build(c) {
    const hx = c.w / 2;
    const hz = c.d / 2;
    const white = col(0xf3efe4);
    const vermilion = col(0xc8452a);
    box(c, c.upper, -hx, 0, -hz, hx, 0.45, hz, white);
    const ix = hx - 0.45;
    const iz = hz - 0.45;
    const bodyH = c.h - 1.8;
    box(c, c.upper, -ix, 0.45, -iz, ix, bodyH, iz, white);
    box(c, c.upper, -ix - 0.02, 0.45, -iz - 0.02, ix + 0.02, 1.0, iz + 0.02, vermilion);
    box(c, c.upper, -ix - 0.05, bodyH - 0.2, -iz - 0.05, ix + 0.05, bodyH, iz + 0.05, vermilion);
    const p = c.f.pt(0, bodyH, 0);
    c.upper.pyramid(
      p[0] - ix - 0.4,
      p[2] - iz - 0.4,
      p[0] + ix + 0.4,
      p[2] + iz + 0.4,
      p[1],
      1.2,
      col(0xb8603a),
    );
    c.upper.cylinder(p[0], p[1] + 1.2, p[2], 0.1, 0.45, 6, col(0xd4a72c));
    if (c.full) {
      const w = ix * 2;
      decoPanel(
        c,
        'front',
        hx - (w / 2) * 0.0 - 0.7,
        hx + 0.7,
        0.45,
        2.2,
        DECO.archDoor,
        WHITE,
        -0.45 + 0.06 + 0.0,
      );
      decoPanel(c, 'front', hx - 0.8, hx + 0.8, 1.2, 2.3, DECO.garland, WHITE, 0.0);
      box(c, c.upper, -0.04, 2.3, hz - 0.8, 0.04, 2.55, hz - 0.7, col(0xc9a227)); // small bell
    }
  },
};
