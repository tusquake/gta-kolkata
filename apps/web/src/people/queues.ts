/**
 * P02 Queues (pure): slot geometry and a small simulation of a line at a Metro entrance, tram stop
 * or popular sweet/phuchka stall. 3-6 people stand in a line, the front is served now and then,
 * leaves, and everyone shuffles one slot forward while newcomers join at the back.
 */
import { routineWeights } from './routines';

export interface Vec2 {
  x: number;
  z: number;
}

export type QueueKind = 'metro' | 'tram' | 'sweet' | 'phuchka';

export const QUEUE_MIN = 3;
export const QUEUE_MAX = 6;
export const SLOT_SPACING = 0.9;
const WALK_SPEED = 1.3;

/** Positions of slot 0..n-1: slot 0 is the head of the line, the rest trail along `dir`. */
export function queueSlots(origin: Vec2, dir: Vec2, n: number, spacing = SLOT_SPACING): Vec2[] {
  const len = Math.hypot(dir.x, dir.z) || 1;
  const dx = dir.x / len;
  const dz = dir.z / len;
  const out: Vec2[] = [];
  for (let i = 0; i < n; i++)
    out.push({ x: origin.x + dx * i * spacing, z: origin.z + dz * i * spacing });
  return out;
}

/** Heading (rotation.y, forward = +z) of someone looking at the head of the line. */
export function queueHeading(dir: Vec2): number {
  return Math.atan2(-dir.x, -dir.z);
}

/** How many people are waiting right now (3..6), by kind and hour; rush hour fills Metro lines. */
export function queueLength(hour: number, kind: QueueKind, rnd: number): number {
  const w =
    kind === 'metro'
      ? Math.max(routineWeights(hour, 'station'), 0.25)
      : kind === 'tram'
        ? Math.max(routineWeights(hour, 'station') * 0.8, 0.25)
        : Math.max(routineWeights(hour, 'sweet'), 0.25);
  const base = QUEUE_MIN + w * (QUEUE_MAX - QUEUE_MIN - 1);
  return Math.max(QUEUE_MIN, Math.min(QUEUE_MAX, Math.round(base + rnd * 1.2)));
}

export interface QueuePerson {
  active: boolean;
  /** Place in line (0 = front), or -1 while walking away after being served. */
  slot: number;
  x: number;
  z: number;
  state: 'waiting' | 'arriving' | 'leaving';
  /** Walking right now (for the walk animation). */
  moving: boolean;
}

export interface QueueOptions {
  rng?: () => number;
  /** Seconds between the front person being served (average). */
  serviceTime?: number;
}

export class QueueLine {
  readonly members: QueuePerson[];
  private readonly rng: () => number;
  private readonly serviceTime: number;
  private serveTimer: number;
  private arriveTimer = 2;
  private target = QUEUE_MIN;
  private readonly side: Vec2;

  constructor(
    readonly origin: Vec2,
    readonly dir: Vec2,
    opts: QueueOptions = {},
  ) {
    this.rng = opts.rng ?? Math.random;
    this.serviceTime = opts.serviceTime ?? 6;
    this.serveTimer = this.serviceTime * (0.5 + this.rng());
    const len = Math.hypot(dir.x, dir.z) || 1;
    this.dir = { x: dir.x / len, z: dir.z / len };
    this.side = { x: -this.dir.z, z: this.dir.x };
    this.members = Array.from({ length: QUEUE_MAX + 2 }, () => ({
      active: false,
      slot: 0,
      x: 0,
      z: 0,
      state: 'waiting' as const,
      moving: false,
    }));
  }

  /** People standing in line (not counting those walking away). */
  get length(): number {
    let n = 0;
    for (const m of this.members) if (m.active && m.slot >= 0) n++;
    return n;
  }

  slotPos(slot: number): Vec2 {
    return {
      x: this.origin.x + this.dir.x * slot * SLOT_SPACING,
      z: this.origin.z + this.dir.z * slot * SLOT_SPACING,
    };
  }

  /** Fills the line instantly with `n` people already standing in place. */
  seed(n: number): void {
    for (const m of this.members) m.active = false;
    for (let i = 0; i < Math.min(n, QUEUE_MAX); i++) {
      const m = this.members[i]!;
      const p = this.slotPos(i);
      Object.assign(m, { active: true, slot: i, x: p.x, z: p.z, state: 'waiting', moving: false });
    }
    this.target = Math.max(QUEUE_MIN, Math.min(QUEUE_MAX, n));
  }

  /** Sets how long the line should be (3..6). It grows and shrinks gradually. */
  setTarget(n: number): void {
    this.target = Math.max(QUEUE_MIN, Math.min(QUEUE_MAX, Math.round(n)));
  }

  update(dt: number): void {
    // Serve the front person.
    this.serveTimer -= dt;
    if (this.serveTimer <= 0) {
      this.serveTimer = this.serviceTime * (0.6 + this.rng() * 0.8);
      const front = this.members.find((m) => m.active && m.slot === 0);
      if (front && !front.moving && this.length >= QUEUE_MIN) {
        front.slot = -1;
        front.state = 'leaving';
        for (const m of this.members) if (m.active && m.slot > 0) m.slot--;
      }
    }
    // Someone new joins the back when the line is shorter than wanted.
    this.arriveTimer -= dt;
    if (this.arriveTimer <= 0) {
      this.arriveTimer = 1.5 + this.rng() * 1.5;
      const n = this.length;
      const free = this.members.find((m) => !m.active);
      if (free && n < this.target) {
        const start = this.slotPos(n + 3);
        Object.assign(free, {
          active: true,
          slot: n,
          x: start.x + this.side.x * 1.5,
          z: start.z + this.side.z * 1.5,
          state: 'arriving',
          moving: true,
        });
      }
    }
    // A line that is too long loses its tail only by serving (no teleporting): nothing to do.
    // Move everyone toward their place.
    for (const m of this.members) {
      if (!m.active) continue;
      const tgt =
        m.slot >= 0
          ? this.slotPos(m.slot)
          : {
              x: this.origin.x + this.side.x * 5 - this.dir.x * 2,
              z: this.origin.z + this.side.z * 5 - this.dir.z * 2,
            };
      const dx = tgt.x - m.x;
      const dz = tgt.z - m.z;
      const d = Math.hypot(dx, dz);
      const step = WALK_SPEED * dt;
      if (d <= step) {
        m.x = tgt.x;
        m.z = tgt.z;
        m.moving = false;
        if (m.slot < 0) m.active = false;
        else m.state = 'waiting';
      } else {
        m.x += (dx / d) * step;
        m.z += (dz / d) * step;
        m.moving = true;
      }
    }
  }
}
