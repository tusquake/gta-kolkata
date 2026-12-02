import { METRO_LINES, RIVER_TUNNEL_Y, TUNNEL_Y, stationById } from './metroData';

export type Pt = [number, number, number];

/** Underground position of a station platform (the river-side ones dip under the Hooghly). */
export function platformPoint(id: string): Pt {
  const s = stationById(id);
  if (!s) throw new Error(`unknown station ${id}`);
  return [s.x, TUNNEL_Y, s.z];
}

/** Ordered station ids from `from` to `to`, changing at Esplanade when needed; null if unreachable. */
export function routeBetween(from: string, to: string): string[] | null {
  if (from === to) return null;
  // Breadth-first search over the line graph (stations are nodes, adjacent stops are edges).
  const adj = new Map<string, string[]>();
  for (const line of METRO_LINES) {
    line.stations.forEach((id, i) => {
      const list = adj.get(id) ?? [];
      if (i > 0) list.push(line.stations[i - 1]!);
      if (i < line.stations.length - 1) list.push(line.stations[i + 1]!);
      adj.set(id, list);
    });
  }
  const prev = new Map<string, string | null>([[from, null]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift()!;
    if (cur === to) break;
    for (const n of adj.get(cur) ?? []) {
      if (!prev.has(n)) {
        prev.set(n, cur);
        queue.push(n);
      }
    }
  }
  if (!prev.has(to)) return null;
  const path: string[] = [];
  for (let c: string | null = to; c; c = prev.get(c) ?? null) path.unshift(c);
  return path;
}

/** Polyline through the platforms, bending down under the river between Howrah Maidan and Esplanade. */
export function pathThrough(stationIds: string[]): { points: Pt[]; stops: number[] } {
  const points: Pt[] = [];
  const stopIdx: number[] = [];
  stationIds.forEach((id, i) => {
    const p = platformPoint(id);
    if (i > 0) {
      const a = platformPoint(stationIds[i - 1]!);
      const crossesRiver = Math.sign(a[0]) !== Math.sign(p[0]) && Math.abs(a[0] - p[0]) > 60;
      if (crossesRiver) {
        const mid1: Pt = [a[0] * 0.55, RIVER_TUNNEL_Y, a[2] + (p[2] - a[2]) * 0.3];
        const mid2: Pt = [p[0] * 0.55, RIVER_TUNNEL_Y, a[2] + (p[2] - a[2]) * 0.7];
        points.push(mid1, mid2);
      }
    }
    stopIdx.push(points.length);
    points.push(p);
  });
  // Convert stop indices to arc lengths.
  const cum = [0];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    cum.push(cum[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  return { points, stops: stopIdx.map((i) => cum[i]!) };
}

export interface RideState {
  pos: Pt;
  /** Unit direction of travel (x, z). */
  dir: [number, number];
  speed: number;
  /** Index into the ride's station list when stopped at a station, else -1. */
  atStation: number;
  /** Index of the next station to arrive at. */
  nextStation: number;
  done: boolean;
}

const CRUISE = 24;
const ACCEL = 2.4;
const BRAKE = 2.8;
const DWELL = 3.2;

/**
 * Simulates one metro journey: accelerate, cruise, brake into each station, dwell, repeat.
 * Pure maths; the game just reads `state` each frame.
 */
export class Ride {
  readonly stationIds: string[];
  private readonly points: Pt[];
  private readonly cum: number[] = [0];
  private readonly stops: number[];
  private s = 0;
  private v = 0;
  private dwell = DWELL * 0.6;
  private next = 1;
  private stoppedAt = 0;
  done = false;

  constructor(stationIds: string[]) {
    this.stationIds = stationIds;
    const p = pathThrough(stationIds);
    this.points = p.points;
    this.stops = p.stops;
    for (let i = 1; i < this.points.length; i++) {
      const a = this.points[i - 1]!;
      const b = this.points[i]!;
      this.cum.push(this.cum[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
    }
  }

  get length(): number {
    return this.cum[this.cum.length - 1]!;
  }

  /** Rough journey time in seconds (cruise only plus dwells); used for UI hints and tests. */
  get estimatedSeconds(): number {
    return this.length / CRUISE + (this.stationIds.length - 1) * (DWELL + CRUISE / ACCEL);
  }

  update(dt: number): RideState {
    if (!this.done) {
      if (this.dwell > 0) {
        this.dwell -= dt;
        this.v = 0;
      } else {
        const target = this.stops[this.next] ?? this.length;
        const dist = Math.max(target - this.s, 0);
        const vStop = Math.sqrt(2 * BRAKE * dist);
        const want = Math.min(CRUISE, vStop);
        this.v += Math.max(-BRAKE * dt, Math.min(ACCEL * dt, want - this.v));
        this.s += this.v * dt;
        if (dist < 0.4 && this.v < 0.8) {
          this.s = target;
          this.v = 0;
          this.stoppedAt = this.next;
          if (this.next >= this.stops.length - 1) this.done = true;
          else {
            this.next++;
            this.dwell = DWELL;
          }
        }
      }
    }
    return this.state();
  }

  private state(): RideState {
    const s = Math.min(this.s, this.length);
    let i = 1;
    while (i < this.cum.length - 1 && this.cum[i]! < s) i++;
    const a = this.points[i - 1]!;
    const b = this.points[i]!;
    const seg = this.cum[i]! - this.cum[i - 1]! || 1;
    const t = (s - this.cum[i - 1]!) / seg;
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    const l = Math.hypot(dx, dz) || 1;
    const stopped = this.v === 0 && (this.dwell > 0 || this.done);
    return {
      pos: [a[0] + dx * t, a[1] + (b[1] - a[1]) * t, a[2] + dz * t],
      dir: [dx / l, dz / l],
      speed: this.v,
      atStation: stopped ? this.stoppedAt : -1,
      nextStation: Math.min(this.next, this.stationIds.length - 1),
      done: this.done,
    };
  }
}
