/**
 * P06 Children playing (pure): a little cricket or football game in a lane. A ball bounces between
 * the kids; when a vehicle approaches they dodge to the kerb (nobody can be hurt: the kids are
 * clear of the carriageway well before a vehicle arrives) and drift back once it has passed.
 * Positions use lane coordinates (u along the lane, w sideways); `toWorld` maps them out.
 */

export type KidGameKind = 'cricket' | 'football';

export interface KidSpot {
  x: number;
  z: number;
  /** Unit tangent of the lane here. */
  tx: number;
  tz: number;
  /** Half the lane width (m). */
  half: number;
  kind: KidGameKind;
}

export interface Vehicle {
  x: number;
  z: number;
  speed: number;
}

export interface Kid {
  u: number;
  w: number;
  homeU: number;
  homeW: number;
  state: 'play' | 'scatter' | 'return';
  /** Facing (radians, forward = +z). */
  heading: number;
  moving: boolean;
}

export interface Ball {
  u: number;
  w: number;
  y: number;
}

export const BALL_RADIUS = 0.11;
export const KID_RUN = 4.5;
export const CALM_AFTER = 2.5;

/** Bounce profile for a ball travelling a leg: f in 0..1, always >= 0, zero at both ends. */
export function bounceHeight(f: number, bounces: number, peak: number): number {
  const c = Math.max(0, Math.min(1, f));
  return peak * Math.abs(Math.sin(c * Math.PI * bounces)) * (1 - c * 0.55);
}

/** How far away a vehicle at `speed` already worries the kids (m). */
export function scatterRange(speed: number): number {
  return Math.min(30, 8 + Math.max(0, speed) * 1.2);
}

/** True when any moving vehicle is close enough to make kids at (x, z) run for the kerb. */
export function isThreatened(x: number, z: number, vehicles: readonly Vehicle[]): boolean {
  for (const v of vehicles) {
    if (v.speed < 1) continue;
    if (Math.hypot(v.x - x, v.z - z) < scatterRange(v.speed)) return true;
  }
  return false;
}

export function toWorld(spot: KidSpot, u: number, w: number): { x: number; z: number } {
  // Left normal of the tangent (matches Route: n = up x t).
  const nx = -spot.tz;
  const nz = spot.tx;
  return { x: spot.x + spot.tx * u + nx * w, z: spot.z + spot.tz * u + nz * w };
}

interface Leg {
  from: number;
  to: number;
  t: number;
  dur: number;
  bounces: number;
  peak: number;
}

export class KidGame {
  readonly kids: Kid[] = [];
  readonly ball: Ball = { u: 0, w: 0, y: BALL_RADIUS };
  private leg: Leg;
  private calmFor = CALM_AFTER;
  private threatened = false;

  constructor(
    readonly spot: KidSpot,
    count = 4,
    private readonly rng: () => number = Math.random,
  ) {
    const n = Math.max(2, Math.min(6, count));
    for (let i = 0; i < n; i++) {
      const cricket = spot.kind === 'cricket';
      // Cricket: bowler and batter at the two ends, fielders in between. Football: a loose cluster.
      const hu = cricket
        ? (i % 2 === 0 ? -3.2 : 3.2) + (i > 1 ? (i - 2) * 1.6 - 1.6 : 0)
        : (i - n / 2) * 1.5;
      const hw = cricket
        ? i > 1
          ? i % 2
            ? 0.8
            : -0.8
          : 0
        : (this.rng() - 0.5) * (spot.half * 0.8);
      this.kids.push({
        u: hu,
        w: hw,
        homeU: hu,
        homeW: hw,
        state: 'play',
        heading: 0,
        moving: false,
      });
    }
    this.leg = { from: 0, to: 1 % n, t: 0, dur: 1.4, bounces: 2, peak: 0.6 };
    this.nextLeg(0, 1 % n);
    this.ball.u = this.kids[0]!.u;
    this.ball.w = this.kids[0]!.w;
  }

  /** True while any kid is on the carriageway (traffic should crawl or wait). */
  get anyOnRoad(): boolean {
    return this.kids.some((k) => Math.abs(k.w) < this.spot.half);
  }

  get scattered(): boolean {
    return this.threatened || this.kids.some((k) => k.state !== 'play');
  }

  private nextLeg(from: number, to: number): void {
    const cricket = this.spot.kind === 'cricket';
    this.leg = {
      from,
      to,
      t: 0,
      dur: cricket ? 1.1 + this.rng() * 0.7 : 0.9 + this.rng() * 0.6,
      bounces: cricket ? 1 : 2,
      peak: cricket ? 0.7 : 0.35,
    };
  }

  update(dt: number, vehicles: readonly Vehicle[]): void {
    const wp = toWorld(this.spot, 0, 0);
    const threat = isThreatened(wp.x, wp.z, vehicles);
    if (threat) this.calmFor = 0;
    else this.calmFor += dt;
    this.threatened = threat || this.calmFor < CALM_AFTER;

    const kerbW = this.spot.half + 1.6;
    for (const k of this.kids) {
      if (this.threatened) {
        if (k.state === 'play' || k.state === 'return') k.state = 'scatter';
      } else if (k.state === 'scatter') k.state = 'return';

      let tu = k.homeU;
      let tw = k.homeW;
      if (k.state === 'scatter') {
        tu = k.u;
        tw = (k.w >= 0 ? 1 : -1) * kerbW;
      }
      const dx = tu - k.u;
      const dw = tw - k.w;
      const d = Math.hypot(dx, dw);
      const step = KID_RUN * dt * (k.state === 'play' ? 0.35 : 1);
      k.moving = d > 0.05;
      if (d <= step) {
        k.u = tu;
        k.w = tw;
        if (k.state === 'return') k.state = 'play';
        k.moving = false;
      } else {
        k.u += (dx / d) * step;
        k.w += (dw / d) * step;
        const wdx = this.spot.tx * dx + -this.spot.tz * dw;
        const wdz = this.spot.tz * dx + this.spot.tx * dw;
        k.heading = Math.atan2(wdx, wdz);
      }
      if (k.state === 'play' && !k.moving) {
        // Idle fidgeting: look toward the ball.
        k.heading = Math.atan2(
          this.spot.tx * (this.ball.u - k.u) - this.spot.tz * (this.ball.w - k.w),
          this.spot.tz * (this.ball.u - k.u) + this.spot.tx * (this.ball.w - k.w),
        );
      }
    }

    if (this.threatened) {
      // The ball stops where it is.
      this.ball.y = Math.max(BALL_RADIUS, this.ball.y - dt * 3);
      return;
    }
    const a = this.kids[this.leg.from]!;
    const b = this.kids[this.leg.to]!;
    this.leg.t += dt;
    const f = Math.min(1, this.leg.t / this.leg.dur);
    this.ball.u = a.u + (b.u - a.u) * f;
    this.ball.w = a.w + (b.w - a.w) * f;
    this.ball.y = BALL_RADIUS + bounceHeight(f, this.leg.bounces, this.leg.peak);
    if (f >= 1) {
      const n = this.kids.length;
      let to = Math.floor(this.rng() * n);
      if (to === this.leg.to) to = (to + 1) % n;
      this.nextLeg(this.leg.to, to);
    }
  }
}
