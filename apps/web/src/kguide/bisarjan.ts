/**
 * Bisarjan procession: on Dashami evening the neighbourhood carries the idol along Strand Road to
 * the ghat, with dhak and dhunuchi. Pure route-progress logic: the world draws the figures. The
 * player may walk with the procession for a small reward. Celebratory and respectful: the idol is
 * lowered gently into the river and the scene ends.
 */
import type { Spot } from './pujaWeek';
import type { PujaDayInfo } from './pujaWeek';

/** Strand Road south from the north end to Princep Ghat, then down the ghat steps. */
export const BISARJAN_ROUTE: readonly Spot[] = [
  { x: 58, z: -250 },
  { x: 58, z: -112 },
  { x: 50, z: -84 },
  { x: 43, z: -71 },
];

export const BISARJAN_FROM = 17;
export const BISARJAN_UNTIL = 20.5;
/** Metres/second the procession walks at. */
export const SPEED = 2;
/** Gentler pace when nobody is near, so the player can catch up. */
export const SLOW_SPEED = 1.3;
export const WALK_RADIUS = 14;
export const CATCH_UP_RADIUS = 45;
export const LOWER_SECONDS = 9;
/** Fraction of the march the player must spend near the idol to earn the reward. */
export const COMPANY_NEEDED = 0.35;
export const REWARD_RUPEES = 600;
export const REWARD_XP = 80;
/** Height of the carried platform above the ground, and how far below it the idol is lowered. */
export const CARRY_HEIGHT = 1.9;
export const LOWER_DEPTH = 5.2;
/** The idol floats out over the river by this many metres while being lowered. */
export const FLOAT_OUT = 7;

export type ProcessionPhase = 'idle' | 'marching' | 'lowering' | 'done';

export interface RoutePoint {
  x: number;
  z: number;
  /** Direction of travel (radians, atan2(dx, dz)). */
  heading: number;
}

export function routeLength(route: readonly Spot[]): number {
  let n = 0;
  for (let i = 1; i < route.length; i++)
    n += Math.hypot(route[i]!.x - route[i - 1]!.x, route[i]!.z - route[i - 1]!.z);
  return n;
}

/** Point and heading at distance `s` metres along the route (clamped to its ends). */
export function pointAt(route: readonly Spot[], s: number): RoutePoint {
  let left = Math.max(0, s);
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1]!;
    const b = route[i]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (left <= len || i === route.length - 1) {
      const t = len > 0 ? Math.min(1, left / len) : 1;
      return {
        x: a.x + (b.x - a.x) * t,
        z: a.z + (b.z - a.z) * t,
        heading: Math.atan2(b.x - a.x, b.z - a.z),
      };
    }
    left -= len;
  }
  const only = route[0] ?? { x: 0, z: 0 };
  return { x: only.x, z: only.z, heading: 0 };
}

/** True while the evening procession may begin: Dashami, between 17:00 and 20:30. */
export function bisarjanTime(info: PujaDayInfo | null, hour: number): boolean {
  return !!info && info.day === 'dashami' && hour >= BISARJAN_FROM && hour < BISARJAN_UNTIL;
}

/** Height of the idol platform while lowering (t 0..1): eased, never jerky. */
export function idolHeight(t: number): number {
  const k = Math.min(1, Math.max(0, t));
  const ease = k * k * (3 - 2 * k);
  return CARRY_HEIGHT - ease * LOWER_DEPTH;
}

export interface ProcessionReward {
  rupees: number;
  xp: number;
  /** The player walked with the procession. */
  walkedWith: boolean;
}

export class Procession {
  phase: ProcessionPhase = 'idle';
  /** Metres marched along the route. */
  distance = 0;
  /** 0..1 progress of the lowering. */
  lowerT = 0;
  /** Seconds the player spent walking beside the idol / total seconds marching. */
  withSeconds = 0;
  marchSeconds = 0;
  readonly length: number;

  constructor(private readonly route: readonly Spot[] = BISARJAN_ROUTE) {
    this.length = routeLength(route);
  }

  get active(): boolean {
    return this.phase === 'marching' || this.phase === 'lowering';
  }

  /** 0..1 along the route. */
  get progress(): number {
    return this.length > 0 ? Math.min(1, this.distance / this.length) : 1;
  }

  start(): boolean {
    if (this.active) return false;
    this.phase = 'marching';
    this.distance = 0;
    this.lowerT = 0;
    this.withSeconds = 0;
    this.marchSeconds = 0;
    return true;
  }

  /** Position of the idol (carried) on the route, with the platform height. */
  idol(): RoutePoint & { y: number; float: number } {
    const p = pointAt(this.route, this.distance);
    const lowering = this.phase === 'lowering' || this.phase === 'done';
    const t = this.phase === 'done' ? 1 : this.lowerT;
    return {
      ...p,
      y: lowering ? idolHeight(t) : CARRY_HEIGHT,
      // While lowering the platform slides west out over the river (x decreases).
      float: lowering ? Math.min(1, t * 2) * FLOAT_OUT : 0,
    };
  }

  /** Advance by dt seconds; `player` is where the player (or vehicle) is, if any. */
  update(dt: number, player: Spot | null): void {
    if (this.phase === 'marching') {
      const here = pointAt(this.route, this.distance);
      const d = player ? Math.hypot(player.x - here.x, player.z - here.z) : Infinity;
      const near = d <= WALK_RADIUS;
      if (near) this.withSeconds += dt;
      this.marchSeconds += dt;
      this.distance = Math.min(
        this.length,
        this.distance + dt * (d > CATCH_UP_RADIUS ? SLOW_SPEED : SPEED),
      );
      if (this.distance >= this.length) {
        this.phase = 'lowering';
        this.lowerT = 0;
      }
    } else if (this.phase === 'lowering') {
      this.lowerT = Math.min(1, this.lowerT + dt / LOWER_SECONDS);
      if (this.lowerT >= 1) this.phase = 'done';
    }
  }

  /** Share of the march the player spent beside the idol (0..1). */
  get company(): number {
    return this.marchSeconds > 0 ? this.withSeconds / this.marchSeconds : 0;
  }

  reward(): ProcessionReward {
    const walkedWith = this.company >= COMPANY_NEEDED;
    return walkedWith
      ? { rupees: REWARD_RUPEES, xp: REWARD_XP, walkedWith }
      : { rupees: 0, xp: 0, walkedWith };
  }

  reset(): void {
    this.phase = 'idle';
    this.distance = 0;
    this.lowerT = 0;
    this.withSeconds = 0;
    this.marchSeconds = 0;
  }
}
