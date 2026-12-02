import type * as THREE from 'three';
import { type Batch, type Kit, colonnade, lamp, steps, tree, windowGrid } from './kit';

export interface PorticoOpts {
  x: number;
  /** z of the façade the portico stands on. */
  front: number;
  pw: number;
  cols: number;
  /** Column height. */
  ph: number;
  /** Depth of the portico (projection from the façade). */
  pd?: number;
  pediment?: boolean;
  trim: THREE.Material;
  colR?: number;
  /** Steps in front (default 4). */
  nSteps?: number;
  /** Tympanum fill (default dark recess). */
  tympanum?: THREE.Material;
}

/** Columned portico with entablature, optional pediment and solid steps. Returns the floor height. */
export function portico(p: Batch, k: Kit, o: PorticoOpts): number {
  const pd = o.pd ?? 5;
  const n = o.nSteps ?? 4;
  const tread = 0.55;
  const top = steps(p, o.trim, o.pw + 2, o.x, o.front + pd + n * tread, n, 0.17, tread, pd);
  const colZ = o.front + pd - 0.7;
  colonnade(
    p,
    o.trim,
    o.cols,
    o.x - o.pw / 2 + 0.7,
    o.x + o.pw / 2 - 0.7,
    top,
    o.ph,
    colZ,
    o.colR ?? 0.6,
  );
  // Back row of pilasters against the wall.
  colonnade(
    p,
    o.trim,
    2,
    o.x - o.pw / 2 + 0.7,
    o.x + o.pw / 2 - 0.7,
    top,
    o.ph,
    o.front + 0.5,
    0.45,
  );
  const ey = top + o.ph + 0.55;
  p.box(o.trim, o.pw + 1.6, 1.1, pd + 0.6, o.x, ey, o.front + pd / 2);
  if (o.pediment !== false) {
    const ph = Math.max(2.2, o.pw * 0.14);
    p.prism(o.trim, o.pw + 1.8, ph, pd + 0.7, o.x, ey + 0.55 + ph / 2, o.front + pd / 2);
    // Recessed tympanum on the front face of the pediment.
    p.prism(
      o.tympanum ?? k.dark,
      o.pw - 0.6,
      ph - 0.7,
      0.12,
      o.x,
      ey + 0.55 + (ph - 0.7) / 2 + 0.2,
      o.front + pd + 0.38,
    );
  } else {
    p.box(o.trim, o.pw + 1.8, 0.5, pd + 0.7, o.x, ey + 0.8, o.front + pd / 2);
  }
  return top;
}

export interface ClassicOpts {
  w: number;
  d: number;
  h: number;
  floors: number;
  zc: number;
  wall: THREE.Material;
  trim: THREE.Material;
  winCols?: number;
  seed?: number;
  arched?: boolean;
  /** White pilaster strips between window bays. */
  pilasters?: boolean;
  portico?: {
    cols: number;
    w: number;
    ph?: number;
    pd?: number;
    pediment?: boolean;
    colR?: number;
  };
}

/** A symmetrical classical block: solid body, plinth, bands, cornice, lit windows, central portico. */
export function classical(p: Batch, k: Kit, o: ClassicOpts): { front: number; roofY: number } {
  const front = o.zc + o.d / 2;
  const fh = o.h / o.floors;
  p.box(o.trim, o.w + 1.2, 0.35, o.d + 1.2, 0, 0.17, o.zc);
  p.box(o.wall, o.w, o.h, o.d, 0, o.h / 2, o.zc, true);
  for (let f = 1; f < o.floors; f++) p.box(o.trim, o.w + 0.5, 0.4, o.d + 0.5, 0, f * fh, o.zc);
  p.box(o.trim, o.w + 1.4, 0.9, o.d + 1.4, 0, o.h + 0.45, o.zc);
  p.box(o.trim, o.w + 0.4, 0.7, 0.35, 0, o.h + 1.25, front + 0.4);
  const cols = o.winCols ?? Math.floor(o.w / 4.2);
  const common = {
    cols,
    y0: fh * 0.55,
    y1: (o.floors - 1) * fh + fh * 0.55,
    rows: o.floors,
    w: 1.5,
    h: Math.min(2.8, fh * 0.55),
    frame: o.trim,
    arched: o.arched,
    seed: o.seed ?? 0,
  };
  windowGrid(p, k, {
    ...common,
    face: 'S',
    from: -o.w / 2 + 3,
    to: o.w / 2 - 3,
    fixed: front + 0.06,
  });
  windowGrid(p, k, {
    ...common,
    face: 'N',
    from: -o.w / 2 + 3,
    to: o.w / 2 - 3,
    fixed: o.zc - o.d / 2 - 0.06,
  });
  const sideCols = Math.max(2, Math.floor(o.d / 4.2));
  for (const [face, fx] of [
    ['E', o.w / 2 + 0.06],
    ['W', -o.w / 2 - 0.06],
  ] as const) {
    windowGrid(p, k, {
      ...common,
      face,
      cols: sideCols,
      from: o.zc - o.d / 2 + 3,
      to: o.zc + o.d / 2 - 3,
      fixed: fx,
    });
  }
  if (o.pilasters) {
    for (let i = 0; i <= cols; i++) {
      const x = -o.w / 2 + 1.2 + (i * (o.w - 2.4)) / cols;
      p.box(o.trim, 0.6, o.h, 0.3, x, o.h / 2, front + 0.15);
    }
  }
  if (o.portico) {
    const po = o.portico;
    p.box(k.dark, 3.6, fh * 0.8, 0.2, 0, fh * 0.4 + 0.2, front + 0.1);
    portico(p, k, {
      x: 0,
      front,
      pw: po.w,
      cols: po.cols,
      ph: po.ph ?? o.h * 0.78,
      pd: po.pd,
      pediment: po.pediment,
      trim: o.trim,
      colR: po.colR,
    });
  }
  return { front, roofY: o.h + 0.9 };
}

/** Lawn strips, a central path, trees and lamps in a front plaza. */
export function plazaGarden(
  p: Batch,
  k: Kit,
  o: { w: number; zFrom: number; zTo: number; pathW?: number; trees?: number; lamps?: boolean },
): void {
  const pathW = o.pathW ?? 8;
  const depth = o.zTo - o.zFrom;
  const zc = (o.zFrom + o.zTo) / 2;
  p.box(k.path, pathW, 0.06, depth, 0, 0.04, zc);
  const lawnW = (o.w - pathW) / 2 - 1.5;
  for (const s of [-1, 1])
    p.box(k.grass, lawnW, 0.06, depth - 1, s * (pathW / 2 + 0.75 + lawnW / 2), 0.04, zc);
  const nT = o.trees ?? 4;
  for (let i = 0; i < nT; i++) {
    const s = i % 2 ? 1 : -1;
    const row = Math.floor(i / 2);
    const x = s * (pathW / 2 + 5 + (row % 2) * 7);
    const z = o.zFrom + 3 + (row * (depth - 6)) / Math.max(1, Math.ceil(nT / 2) - 1);
    tree(p, k, x, z);
  }
  if (o.lamps !== false) {
    for (const s of [-1, 1]) {
      lamp(p, k, s * (pathW / 2 + 0.6), o.zFrom + 2);
      lamp(p, k, s * (pathW / 2 + 0.6), o.zTo - 2);
    }
  }
}
