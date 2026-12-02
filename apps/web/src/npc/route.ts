import { groundHeightAt } from '../world/terrain';

/** A path for NPCs, authored as corner points; `widths[i]` is the road width of edge i -> i+1. */
export interface RouteDef {
  id: string;
  closed: boolean;
  pts: [number, number][];
  widths: number[];
}

export interface RoutePoint {
  /** Centre-line position (y from the terrain). */
  x: number;
  y: number;
  z: number;
  /** Unit tangent (direction of increasing s) on the ground plane. */
  tx: number;
  tz: number;
  /** Unit LEFT normal of the direction of travel (= up x tangent). */
  nx: number;
  nz: number;
  /** Half the road width here. */
  half: number;
  heading: number;
}

const STEP = 1; // metres between resampled points

/** Quadratic Bezier rounding of corners so vehicles turn smoothly instead of snapping 90 degrees. */
function roundCorners(
  pts: [number, number][],
  widths: number[],
  closed: boolean,
  radius: number,
): { x: number; z: number; w: number }[] {
  const n = pts.length;
  const out: { x: number; z: number; w: number }[] = [];
  const get = (i: number) => pts[((i % n) + n) % n]!;
  const wAt = (i: number) => widths[Math.min(Math.max(i, 0), widths.length - 1)] ?? 8;
  for (let i = 0; i < n; i++) {
    const v = get(i);
    const isEnd = !closed && (i === 0 || i === n - 1);
    if (isEnd) {
      out.push({ x: v[0], z: v[1], w: wAt(i === 0 ? 0 : i - 1) });
      continue;
    }
    const p = get(i - 1);
    const q = get(i + 1);
    const dp = Math.hypot(p[0] - v[0], p[1] - v[1]);
    const dq = Math.hypot(q[0] - v[0], q[1] - v[1]);
    const rp = Math.min(radius, dp / 2);
    const rq = Math.min(radius, dq / 2);
    const a: [number, number] = [
      v[0] + ((p[0] - v[0]) / dp) * rp,
      v[1] + ((p[1] - v[1]) / dp) * rp,
    ];
    const b: [number, number] = [
      v[0] + ((q[0] - v[0]) / dq) * rq,
      v[1] + ((q[1] - v[1]) / dq) * rq,
    ];
    const w = wAt(i - 1);
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      const u = 1 - t;
      out.push({
        x: u * u * a[0] + 2 * u * t * v[0] + t * t * b[0],
        z: u * u * a[1] + 2 * u * t * v[1] + t * t * b[1],
        w,
      });
    }
  }
  return out;
}

/** Smooth, uniformly sampled centre line with per-sample tangent/normal and road width. */
export class Route {
  readonly id: string;
  readonly closed: boolean;
  readonly length: number;
  private readonly pts: RoutePoint[] = [];

  constructor(def: RouteDef, cornerRadius = 10) {
    this.id = def.id;
    this.closed = def.closed;
    const rough = roundCorners(def.pts, def.widths, def.closed, cornerRadius);
    if (def.closed) rough.push(rough[0]!);
    // cumulative length
    const cum = [0];
    for (let i = 1; i < rough.length; i++) {
      cum.push(
        cum[i - 1]! + Math.hypot(rough[i]!.x - rough[i - 1]!.x, rough[i]!.z - rough[i - 1]!.z),
      );
    }
    this.length = cum[cum.length - 1]!;
    const count = Math.max(2, Math.floor(this.length / STEP));
    const xs: { x: number; z: number; w: number }[] = [];
    let j = 0;
    for (let k = 0; k <= count; k++) {
      const s = (k / count) * this.length;
      while (j < cum.length - 2 && cum[j + 1]! < s) j++;
      const seg = cum[j + 1]! - cum[j]! || 1;
      const t = (s - cum[j]!) / seg;
      const a = rough[j]!;
      const b = rough[j + 1]!;
      xs.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, w: a.w });
    }
    xs.forEach((p, i) => {
      const prev = xs[Math.max(i - 1, 0)]!;
      const next = xs[Math.min(i + 1, xs.length - 1)]!;
      let tx = next.x - prev.x;
      let tz = next.z - prev.z;
      const l = Math.hypot(tx, tz) || 1;
      tx /= l;
      tz /= l;
      this.pts.push({
        x: p.x,
        y: groundHeightAt(p.x, p.z),
        z: p.z,
        tx,
        tz,
        nx: tz,
        nz: -tx,
        half: p.w / 2,
        heading: Math.atan2(tx, tz),
      });
    });
  }

  /** Point at arc length s (wraps on closed routes, clamps on open ones). */
  at(s: number): RoutePoint {
    const n = this.pts.length - 1;
    let u = this.closed
      ? ((s % this.length) + this.length) % this.length
      : Math.min(Math.max(s, 0), this.length);
    u = (u / this.length) * n;
    const i = Math.min(Math.floor(u), n - 1);
    const t = u - i;
    const a = this.pts[i]!;
    const b = this.pts[i + 1]!;
    const l = (p: number, q: number) => p + (q - p) * t;
    const tx = l(a.tx, b.tx);
    const tz = l(a.tz, b.tz);
    const m = Math.hypot(tx, tz) || 1;
    return {
      x: l(a.x, b.x),
      y: l(a.y, b.y),
      z: l(a.z, b.z),
      tx: tx / m,
      tz: tz / m,
      nx: tz / m,
      nz: -tx / m,
      half: a.half,
      heading: Math.atan2(tx, tz),
    };
  }

  /** Arc length of the sample closest to (x, z). */
  nearestS(x: number, z: number): number {
    let best = 0;
    let bd = Infinity;
    this.pts.forEach((p, i) => {
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return (best / (this.pts.length - 1)) * this.length;
  }

  /** Signed forward distance from s0 to s1 along the route (wrapping on closed routes). */
  forwardDistance(s0: number, s1: number): number {
    const d = s1 - s0;
    return this.closed ? ((d % this.length) + this.length) % this.length : d;
  }
}
