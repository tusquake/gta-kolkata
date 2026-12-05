/**
 * P05 Road users (pure behaviour): cyclists, handcart pullers and rickshaw pullers share the
 * avenues with the cars. They are slow, ring a bell, nudge toward the kerb when a vehicle comes up
 * behind them, and stay quiet and slow near places of worship. Cars queue politely behind them
 * (`followCap`). No bodies and no harm: this is a lightweight kinematic follower along a Route.
 */

export type RoadUserKind = 'cyclist' | 'handcart' | 'rickshaw';

export interface RoadUserSpec {
  /** Cruise speed range (m/s). */
  speed: readonly [number, number];
  /** Nose-to-tail length including the rider/puller (m). */
  length: number;
  /** Spawn weight. */
  weight: number;
}

export const ROAD_USER_SPECS: Record<RoadUserKind, RoadUserSpec> = {
  cyclist: { speed: [3.6, 5], length: 1.9, weight: 0.5 },
  handcart: { speed: [1.1, 1.7], length: 3.4, weight: 0.25 },
  rickshaw: { speed: [2.2, 3.0], length: 3.2, weight: 0.25 },
};

const KINDS: RoadUserKind[] = ['cyclist', 'handcart', 'rickshaw'];

export function pickKind(rnd: number): RoadUserKind {
  let r = rnd;
  for (const k of KINDS) {
    r -= ROAD_USER_SPECS[k].weight;
    if (r <= 0) return k;
  }
  return 'cyclist';
}

export function cruiseSpeed(kind: RoadUserKind, rnd: number): number {
  const [a, b] = ROAD_USER_SPECS[kind].speed;
  return a + (b - a) * rnd;
}

/** Roads this wide (half-width, m) are avenues where road users ride. Lanes are too narrow. */
export const AVENUE_HALF = 6;
export const isAvenue = (half: number): boolean => half >= AVENUE_HALF;

/** Lateral offset from the centre line (left of travel is positive) where the user rides. */
export function kerbOffset(half: number): number {
  return Math.max(2.8, Math.min(4.4, half - 2.6));
}

/**
 * Speed limit (m/s) for a car whose distance to the road user ahead is `gap` metres. Far away there
 * is no limit; closer in the car matches the slow user's pace and only creeps up on it.
 */
export const FOLLOW_RANGE = 16;
export function followCap(gap: number, userSpeed: number): number {
  if (gap > FOLLOW_RANGE) return Infinity;
  return userSpeed + Math.max(0, gap) * 0.25;
}

export interface RoadUser {
  kind: RoadUserKind;
  /** Distance along the route. */
  s: number;
  /** Cruise speed and current speed. */
  cruise: number;
  v: number;
  /** Seconds until the next idle bell. */
  bellIn: number;
  /** 0..1 how far they have nudged to the kerb. */
  swerve: number;
  /** Seconds before another bell may ring. */
  bellCooldown: number;
}

export interface RoadUserContext {
  /** Calm zone (place of worship): no bell, slower pace. */
  calm: boolean;
  /** Nearest vehicle behind this user: metres behind and its speed, or null. */
  behind: { gap: number; speed: number } | null;
  /** Is the user close enough to the player to be heard? */
  audible: boolean;
}

export function makeRoadUser(kind: RoadUserKind, s: number, rng: () => number): RoadUser {
  const cruise = cruiseSpeed(kind, rng());
  return { kind, s, cruise, v: cruise, bellIn: 6 + rng() * 10, swerve: 0, bellCooldown: 0 };
}

/** Distance (m) behind at which a faster vehicle makes the user nudge aside and ring. */
export const ALERT_GAP = 9;

/** Advances one user by dt; returns true when they ring their bell this step. */
export function stepRoadUser(u: RoadUser, dt: number, ctx: RoadUserContext, rng: () => number) {
  const target = ctx.calm ? u.cruise * 0.6 : u.cruise;
  u.v += Math.max(-3 * dt, Math.min(1.2 * dt, target - u.v));
  u.s += u.v * dt;
  u.bellCooldown = Math.max(0, u.bellCooldown - dt);
  u.bellIn -= dt;

  const alerted = !!ctx.behind && ctx.behind.gap < ALERT_GAP && ctx.behind.speed > u.v + 1;
  u.swerve = Math.max(0, Math.min(1, u.swerve + (alerted ? 2.2 : -0.6) * dt));

  let ring = false;
  if (!ctx.calm && ctx.audible && u.bellCooldown <= 0) {
    if (alerted || u.bellIn <= 0) ring = true;
  }
  if (u.bellIn <= 0) u.bellIn = 8 + rng() * 10;
  if (ring) u.bellCooldown = 4;
  return ring;
}
