import { DECO } from '../facade';
import {
  IRON,
  TRIM,
  WHITE,
  acBox,
  balcony,
  box,
  ceilingQuad,
  col,
  decoPanel,
  decoQuad,
  flatRoof,
  ltri,
  posterPanel,
  roofClutter,
  sideLength,
  upperWall,
  windowRect,
  shopWall,
  sp,
  DECO_PLAIN,
  SHOP_H,
  STOREY,
  type Side,
} from './kit';
import type { Archetype, BuildCtx } from './types';
const SIDES: Side[] = ['front', 'back', 'left', 'right'];
const lighter = (c: BuildCtx, t: number) => c.tint.clone().lerp(WHITE, t);

/** Colonial shophouse with an arcaded veranda: arch frames over a recessed shopfront. */
export const shophouse: Archetype = {
  id: 'shophouse-arcade',
  weight: 14,
  palette: [0xe6c98a, 0xefe2bd, 0xe3b9a6, 0xbfd1c4, 0xc3d3de, 0xf2d58b, 0xd9b48f],
  plan: (rng) => {
    const storeys = 2 + Math.floor(rng() * 2);
    return { w: 6.4 + rng(), d: 5.8 + rng() * 1.2, storeys, h: SHOP_H + storeys * STOREY };
  },
  build(c) {
    const hx = c.w / 2;
    const hz = c.d / 2;
    const rec = 1.6;
    for (const s of ['back', 'left', 'right'] as Side[]) upperWall(c, s, 0, SHOP_H);
    shopWall(c, 'front', rec);
    ceilingQuad(c, c.upper, SHOP_H - 0.02, -hx, hz - rec, hx, hz, TRIM);
    for (const s of SIDES) upperWall(c, s, SHOP_H, c.h);
    const n = Math.max(3, Math.round(c.w / 2.2));
    const aw = c.w / n;
    const cream = lighter(c, 0.55);
    for (let i = 0; i < n; i++)
      decoQuad(
        c,
        [
          [-hx + i * aw, 0, hz + 0.01],
          [-hx + (i + 1) * aw, 0, hz + 0.01],
          [-hx + (i + 1) * aw, SHOP_H, hz + 0.01],
          [-hx + i * aw, SHOP_H, hz + 0.01],
        ],
        DECO.archFrame,
        cream,
      );
    box(c, c.upper, -hx - 0.1, SHOP_H - 0.1, hz - 0.05, hx + 0.1, SHOP_H + 0.22, hz + 0.18, TRIM); // arcade cornice
    if (c.full) {
      const bays = Math.max(1, Math.round(c.w / 4));
      for (let f = 1; f < c.storeys; f++) {
        for (let b = 0; b < bays; b++) {
          if (c.r() < 0.35) continue;
          const mid = ((b + 0.5) * c.w) / bays;
          balcony(
            c,
            'front',
            mid - 1.1,
            mid + 1.1,
            SHOP_H + (f - 1) * STOREY + 0.1,
            0.9,
            true,
            c.r() < 0.5,
          );
        }
      }
      for (let k = 0; k < 2; k++)
        if (c.r() < 0.5)
          acBox(
            c,
            c.r() < 0.5 ? 'left' : 'right',
            1.5 + c.r() * (c.d - 3),
            SHOP_H + 1.4 + Math.floor(c.r() * (c.storeys - 1)) * STOREY,
          );
    }
    flatRoof(c, c.h, undefined, 0.75);
    roofClutter(c, c.h + 0.05, c.r() < 0.7 ? 1 : 0);
  },
};

/** Mansion with a Corinthian-style portico (columns, entablature and pediment). */
export const mansion: Archetype = {
  id: 'mansion-columns',
  weight: 6,
  palette: [0xf1e9d2, 0xf4ecc8, 0xe8dcb8, 0xf2d58b, 0xeadfcf],
  plan: (rng) => {
    const storeys = 2 + (rng() < 0.4 ? 1 : 0);
    return { w: 7 + rng() * 0.3, d: 6.4 + rng() * 0.6, storeys, h: 4.4 + storeys * STOREY };
  },
  build(c) {
    const hz = c.d / 2;
    const G = 4.4;
    for (const s of SIDES) {
      upperWall(c, s, 0, G);
      upperWall(c, s, G, c.h);
    }
    const white = col(0xf3efe2);
    const cols = [-2.4, -0.8, 0.8, 2.4];
    const top = G + STOREY - 0.45;
    const pz = hz + 1.3;
    box(c, c.upper, -3.1, 0, hz, 3.1, 0.3, pz + 0.55, TRIM); // steps
    box(c, c.upper, -2.9, 0.3, hz, 2.9, 0.55, pz + 0.35, TRIM);
    for (const lx of cols) {
      const p = c.f.pt(lx, 0.55, pz);
      c.upper.cylinder(p[0], p[1], p[2], 0.27, top - 0.55, c.full ? 10 : 6, white);
      box(c, c.upper, lx - 0.4, top - 0.05, pz - 0.4, lx + 0.4, top + 0.4, pz + 0.4, white); // capital
      if (c.full) box(c, c.upper, lx - 0.34, 0.55, pz - 0.34, lx + 0.34, 0.8, pz + 0.34, white);
    }
    box(c, c.upper, -3.05, top + 0.4, hz, 3.05, top + 0.95, pz + 0.5, white); // entablature
    const apex = top + 0.95 + 1.5;
    ltri(
      c,
      c.upper,
      [-3.15, top + 0.95, pz + 0.5],
      [3.15, top + 0.95, pz + 0.5],
      [0, apex, pz + 0.5],
      [DECO_PLAIN, DECO_PLAIN, DECO_PLAIN],
      white,
    );
    box(c, c.upper, -3.15, top + 0.95, hz, 3.15, top + 1.0, pz + 0.5, TRIM);
    decoPanel(c, 'front', c.w / 2 - 1, c.w / 2 + 1, 0.55, 3.7, DECO.archDoor, WHITE, 0.06);
    if (c.full) {
      decoPanel(c, 'front', c.w / 2 - 1.2, c.w / 2 + 1.2, G + 0.1, G + 1.1, DECO.lace, WHITE, 0.1);
      for (const s of ['left', 'right'] as Side[])
        for (let k = 0; k < 2; k++) {
          const w = windowRect(c, s, k, 0);
          decoPanel(c, s, w.s0, w.s1, 0.9, 3.4, DECO.archWindow, col(0xd8d0bd), 0.03);
        }
    }
    flatRoof(c, c.h, undefined, 0.95);
    // Low dome over the centre.
    const p = c.f.pt(0, c.h + 0.06, 0);
    c.upper.cylinder(p[0], p[1], p[2], 1.8, 0.5, 8, white);
    c.upper.cylinder(p[0], p[1] + 0.5, p[2], 1.7, 1.3, 8, white, undefined, 0.2);
    roofClutter(c, c.h + 0.05, 1);
  },
};

/** Commercial block with a corner clock tower. */
export const clockTower: Archetype = {
  id: 'clock-tower',
  weight: 2,
  palette: [0xe9ddc0, 0xd9c7a0, 0xe3b9a6, 0xc9d2c0],
  plan: (rng) => {
    const storeys = 3 + Math.floor(rng() * 3);
    return { w: 6.4 + rng() * 0.6, d: 6.4 + rng() * 0.6, storeys, h: SHOP_H + storeys * STOREY };
  },
  build(c) {
    const hx = c.w / 2;
    const hz = c.d / 2;
    shopWall(c, 'front');
    shopWall(c, 'right');
    upperWall(c, 'back', 0, SHOP_H);
    upperWall(c, 'left', 0, SHOP_H);
    for (const s of SIDES) upperWall(c, s, SHOP_H, c.h);
    flatRoof(c, c.h, undefined, 0.7);
    // Tower on the front-right corner.
    const tx0 = hx - 2.5;
    const tz0 = hz - 2.5;
    const shaft = 5.2;
    box(c, c.upper, tx0, c.h, tz0, hx, c.h + shaft, hz, c.tint);
    box(
      c,
      c.upper,
      tx0 - 0.15,
      c.h + shaft,
      tz0 - 0.15,
      hx + 0.15,
      c.h + shaft + 0.35,
      hz + 0.15,
      TRIM,
    );
    box(
      c,
      c.upper,
      tx0 + 0.2,
      c.h + shaft + 0.35,
      tz0 + 0.2,
      hx - 0.2,
      c.h + shaft + 1.5,
      hz - 0.2,
      col(0x6b7468),
    );
    const q = c.f.pt((tx0 + hx) / 2, c.h + shaft + 1.5, (tz0 + hz) / 2);
    c.upper.pyramid(q[0] - 1.1, q[2] - 1.1, q[0] + 1.1, q[2] + 1.1, q[1], 1.9, col(0x4a5448));
    // Clock faces on the front and right of the tower shaft.
    const cy = c.h + 1.8;
    decoQuad(
      c,
      [
        [tx0 + 0.3, cy, hz + 0.03],
        [hx - 0.3, cy, hz + 0.03],
        [hx - 0.3, cy + 1.9, hz + 0.03],
        [tx0 + 0.3, cy + 1.9, hz + 0.03],
      ],
      DECO.clock,
    );
    decoQuad(
      c,
      [
        [hx + 0.03, cy, hz - 0.3],
        [hx + 0.03, cy, tz0 + 0.3],
        [hx + 0.03, cy + 1.9, tz0 + 0.3],
        [hx + 0.03, cy + 1.9, hz - 0.3],
      ],
      DECO.clock,
    );
    if (c.full) {
      roofClutter(c, c.h + 0.05, 1);
      for (let f = 1; f < c.storeys; f++) {
        if (c.r() < 0.6)
          balcony(c, 'front', 0.6, 2.8, SHOP_H + (f - 1) * STOREY + 0.1, 0.8, true, c.r() < 0.4);
      }
    }
  },
};

/** School / college block: ground arcade, central pediment, name board and chhatris. */
export const college: Archetype = {
  id: 'college',
  weight: 3,
  palette: [0xf2d58b, 0xf4e2a8, 0xe9d9a0, 0xefe2bd],
  plan: (rng) => ({ w: 7.2, d: 6.2 + rng() * 0.8, storeys: 3, h: 4.2 + 3 * STOREY }),
  build(c) {
    const hx = c.w / 2;
    const hz = c.d / 2;
    const G = 4.2;
    for (const s of ['back', 'left', 'right'] as Side[]) {
      upperWall(c, s, 0, G);
    }
    const rec = 1.4;
    upperWall(c, 'front', 0, G, col(0x8a8272), rec); // shaded recess
    ceilingQuad(c, c.upper, G - 0.02, -hx, hz - rec, hx, hz, TRIM);
    for (const s of SIDES) upperWall(c, s, G, c.h);
    const n = 4;
    const aw = c.w / n;
    const cream = lighter(c, 0.5);
    for (let i = 0; i < n; i++)
      decoQuad(
        c,
        [
          [-hx + i * aw, 0, hz + 0.01],
          [-hx + (i + 1) * aw, 0, hz + 0.01],
          [-hx + (i + 1) * aw, G, hz + 0.01],
          [-hx + i * aw, G, hz + 0.01],
        ],
        DECO.archFrame,
        cream,
      );
    posterPanel(
      c,
      'front',
      c.w / 2 - 2,
      c.w / 2 + 2,
      G + 0.2,
      G + 0.2 + 1.5,
      'institution',
      Math.floor(c.r() * 4),
      0.06,
    );
    box(c, c.upper, -hx - 0.1, G - 0.1, hz - 0.05, hx + 0.1, G + 0.2, hz + 0.18, TRIM);
    flatRoof(c, c.h, undefined, 0.8);
    ltri(
      c,
      c.upper,
      [-1.9, c.h, hz + 0.02],
      [1.9, c.h, hz + 0.02],
      [0, c.h + 1.8, hz + 0.02],
      [DECO_PLAIN, DECO_PLAIN, DECO_PLAIN],
      lighter(c, 0.5),
    );
    if (c.full) {
      for (const lx of [-hx + 0.9, hx - 0.9]) {
        const p = c.f.pt(lx, c.h + 0.06, hz - 0.9);
        c.upper.cylinder(p[0], p[1], p[2], 0.55, 0.9, 8, lighter(c, 0.4));
        c.upper.cylinder(p[0], p[1] + 0.9, p[2], 0.6, 0.6, 8, lighter(c, 0.4), undefined, 0.05);
      }
      box(c, c.upper, 0.2, c.h, -0.1, 0.32, c.h + 4.5, 0.02, WHITE); // flagpole
      for (let k = 0; k < 2; k++)
        acBox(
          c,
          c.r() < 0.5 ? 'left' : 'right',
          1.5 + c.r() * (c.d - 3),
          G + 1.4 + Math.floor(c.r() * 2) * STOREY,
        );
    }
    roofClutter(c, c.h + 0.05, 1);
  },
};

/** Peeling, half-abandoned mansion with trees growing from the roof. */
export const ruin: Archetype = {
  id: 'ruin-mansion',
  weight: 6,
  palette: [0x9a9a88, 0xa89f88, 0x8f9a8a, 0xb0a590, 0x9c8f80],
  plan: (rng) => {
    const storeys = 2 + Math.floor(rng() * 3);
    return { w: 6 + rng() * 1.2, d: 6 + rng(), storeys, h: 4.4 + storeys * STOREY };
  },
  build(c) {
    const hx = c.w / 2;
    const hz = c.d / 2;
    const G = 4.4;
    for (const s of SIDES) {
      upperWall(c, s, 0, G);
      upperWall(c, s, G, c.h);
    }
    const dark = col(0x6a5d4a);
    if (c.full) {
      // Peeled plaster patches exposing brick, boarded windows, hanging roots.
      for (let i = 0; i < 6; i++) {
        const s = SIDES[Math.floor(c.r() * 4)]!;
        const len = sideLength(c, s);
        const w0 = c.r() * (len - 2);
        const y0 = c.r() * (c.h - 3);
        decoPanel(
          c,
          s,
          w0,
          w0 + 1 + c.r() * 1.6,
          y0,
          y0 + 1 + c.r() * 1.8,
          c.r() < 0.5 ? DECO.brick : DECO.ruin,
          WHITE,
          0.03,
        );
      }
      for (let f = 0; f < c.storeys; f++) {
        for (let k = 0; k < 2; k++) {
          if (c.r() < 0.5) continue;
          const w = windowRect(c, 'front', k, G + f * STOREY);
          decoPanel(c, 'front', w.s0, w.s1, w.y0, w.y1, DECO.plain, dark, 0.05);
          decoPanel(
            c,
            'front',
            w.s0,
            w.s1,
            w.y0 + 0.8,
            w.y0 + 1.0,
            DECO.plain,
            col(0x8a6a3a),
            0.07,
          ); // boards
        }
      }
    }
    flatRoof(c, c.h, col(0x59574f), 0.7, 0.45);
    const green = [col(0x3f6a2c), col(0x2f5a2c), col(0x58853a)];
    const tx = (c.r() - 0.5) * (c.w - 2.5);
    const tz = (c.r() - 0.5) * (c.d - 2.5);
    box(c, c.upper, tx - 0.18, c.h, tz - 0.18, tx + 0.18, c.h + 1.8, tz + 0.18, col(0x4b3a2a));
    const p = c.f.pt(tx, c.h + 2.2, tz);
    c.upper.blob(p[0], p[1], p[2], 1.8, 1.3, 1.7, green[0]!);
    c.upper.blob(p[0] + 0.9, p[1] + 0.9, p[2] - 0.4, 1.3, 1.0, 1.2, green[1]!);
    c.upper.blob(p[0] - 0.8, p[1] - 0.2, p[2] + 0.6, 1.2, 0.9, 1.1, green[2]!);
    if (c.full) {
      // Aerial roots down the front wall and a cracked cornice.
      for (let i = 0; i < 4; i++) {
        const s = c.r() * c.w;
        const [lx, lz] = sp(c, 'front', s, 0.06);
        box(
          c,
          c.upper,
          lx - 0.05,
          c.h - 2 - c.r() * 5,
          lz,
          lx + 0.05,
          c.h,
          lz + 0.1,
          col(0x3d3126),
        );
      }
      box(c, c.upper, -hx, c.h - 0.5, hz, -hx + 1.5 + c.r() * 2, c.h, hz + 0.25, IRON);
    }
  },
};
