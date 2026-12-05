/**
 * CL03 street animals, pure state machines. Dogs sleep in shade at midday and wander at dusk, and lift
 * their heads and wag if you stop near. Cows lie on a lane and traffic goes around, then they amble
 * to the kerb. Neither can be hurt: nothing here reads a collision.
 */
import { clamp01, dayWindow } from './shared';

export type DogState = 'sleep' | 'idle' | 'wander' | 'alert';
export type DogMood = 'sleepy' | 'calm' | 'active';

export interface Dog {
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  heading: number;
  state: DogState;
  /** The state before the player stopped near (restored when they leave). */
  prior: Exclude<DogState, 'alert'>;
  timer: number;
  tx: number;
  tz: number;
  /** 0 head down, 1 head up. */
  headUp: number;
  /** 0 tail still, 1 wagging. */
  wag: number;
}

export interface DogContext {
  hour: number;
  /** Distance to the player (m). */
  dist: number;
  /** Player speed (m/s). */
  speed: number;
  /** Player position (the dog looks at them when alert). */
  px: number;
  pz: number;
  rng: () => number;
}

export const DOG_ALERT_RANGE = 9;
export const DOG_WANDER_RADIUS = 9;

export function dogMood(hour: number): DogMood {
  if (hour >= 10.5 && hour < 16.5) return 'sleepy';
  if (hour >= 16.5 && hour < 20.5) return 'active';
  return 'calm';
}

export function makeDog(x: number, z: number, rng: () => number): Dog {
  return {
    x,
    z,
    homeX: x,
    homeZ: z,
    heading: rng() * Math.PI * 2,
    state: 'idle',
    prior: 'idle',
    timer: 1 + rng() * 4,
    tx: x,
    tz: z,
    headUp: 0.5,
    wag: 0,
  };
}

function pickNext(mood: DogMood, rng: () => number): Exclude<DogState, 'alert'> {
  if (mood === 'sleepy') return rng() < 0.9 ? 'sleep' : 'idle';
  if (mood === 'active') return rng() < 0.7 ? 'wander' : 'idle';
  return rng() < 0.25 ? 'wander' : rng() < 0.4 ? 'sleep' : 'idle';
}

function enter(d: Dog, s: Exclude<DogState, 'alert'>, rng: () => number): void {
  d.state = s;
  d.prior = s;
  if (s === 'wander') {
    const a = rng() * Math.PI * 2;
    const r = 2 + rng() * (DOG_WANDER_RADIUS - 2);
    d.tx = d.homeX + Math.cos(a) * r;
    d.tz = d.homeZ + Math.sin(a) * r;
    d.timer = 12;
  } else d.timer = s === 'sleep' ? 12 + rng() * 20 : 3 + rng() * 5;
}

/** Advances a dog by dt seconds. */
export function stepDog(d: Dog, dt: number, c: DogContext): void {
  const near = c.dist < DOG_ALERT_RANGE && c.speed < 0.8;
  if (near && d.state !== 'alert') {
    d.prior = d.state;
    d.state = 'alert';
  } else if (!near && d.state === 'alert' && (c.dist > DOG_ALERT_RANGE + 3 || c.speed > 2)) {
    enter(d, d.prior === 'wander' ? 'idle' : d.prior, c.rng);
  }
  const mood = dogMood(c.hour);
  if (d.state !== 'alert') {
    d.timer -= dt;
    if (d.timer <= 0) enter(d, pickNext(mood, c.rng), c.rng);
    // The weather of the day wins: a dog that is wandering at midday lies down soon.
    if (mood === 'sleepy' && d.state === 'wander' && d.timer > 3) d.timer = 3;
  }
  if (d.state === 'wander') {
    const dx = d.tx - d.x;
    const dz = d.tz - d.z;
    const l = Math.hypot(dx, dz);
    if (l < 0.5) d.timer = Math.min(d.timer, 0);
    else {
      d.heading = Math.atan2(dx, dz);
      d.x += (dx / l) * 1.1 * dt;
      d.z += (dz / l) * 1.1 * dt;
    }
  } else if (d.state === 'alert') {
    d.heading = Math.atan2(c.px - d.x, c.pz - d.z);
  }
  const head =
    d.state === 'sleep' ? 0 : d.state === 'alert' ? 1 : d.state === 'wander' ? 0.8 : 0.55;
  d.headUp += (head - d.headUp) * clamp01(dt * 4);
  const wag = d.state === 'alert' ? 1 : d.state === 'wander' ? 0.3 : 0;
  d.wag += (wag - d.wag) * clamp01(dt * 5);
}

// ---- cows ----------------------------------------------------------------------------------

export type CowState = 'lying' | 'rising' | 'walking' | 'grazing';

export interface Cow {
  x: number;
  z: number;
  /** Where it lies on the lane and where it rests by the kerb. */
  laneX: number;
  laneZ: number;
  kerbX: number;
  kerbZ: number;
  heading: number;
  state: CowState;
  timer: number;
  /** 0 lying down, 1 standing. */
  rise: number;
  /** Walking towards the lane (true) or the kerb (false). */
  toLane: boolean;
}

export function makeCow(
  lane: { x: number; z: number },
  kerb: { x: number; z: number },
  heading: number,
  rng: () => number,
): Cow {
  return {
    x: lane.x,
    z: lane.z,
    laneX: lane.x,
    laneZ: lane.z,
    kerbX: kerb.x,
    kerbZ: kerb.z,
    heading,
    state: 'lying',
    timer: 30 + rng() * 50,
    rise: 0,
    toLane: false,
  };
}

/** A cow is in the way of traffic while it lies on the lane, gets up or walks near it. */
export function cowBlocking(c: Cow): boolean {
  if (c.state === 'lying' || c.state === 'rising') return true;
  return c.state === 'walking' && Math.hypot(c.x - c.laneX, c.z - c.laneZ) < 3;
}

/** Speed (m/s) cars should creep at around this cow, 0 when it does not block. */
export function cowHintSpeed(c: Cow): number {
  if (!cowBlocking(c)) return 0;
  return c.state === 'lying' ? 0.6 : 1.2;
}

export interface CowContext {
  /** Distance to the nearest fast vehicle (m), Infinity if none. */
  threat: number;
  rng: () => number;
}

/** Advances a cow. A fast vehicle close by makes a lying cow get up and move off. */
export function stepCow(c: Cow, dt: number, ctx: CowContext): void {
  c.timer -= dt;
  switch (c.state) {
    case 'lying':
      if (c.timer <= 0 || (ctx.threat < 10 && c.rise < 0.05 && c.timer < 55)) {
        c.state = 'rising';
        c.timer = 1.8;
      }
      break;
    case 'rising':
      c.rise = clamp01(c.rise + dt / 1.8);
      if (c.rise >= 1) {
        c.state = 'walking';
        c.toLane = false;
      }
      break;
    case 'walking': {
      const tx = c.toLane ? c.laneX : c.kerbX;
      const tz = c.toLane ? c.laneZ : c.kerbZ;
      const dx = tx - c.x;
      const dz = tz - c.z;
      const l = Math.hypot(dx, dz);
      if (l < 0.3) {
        if (c.toLane) {
          c.state = 'lying';
          c.timer = 40 + ctx.rng() * 50;
        } else {
          c.state = 'grazing';
          c.timer = 25 + ctx.rng() * 35;
        }
      } else {
        c.heading = Math.atan2(dx, dz);
        c.x += (dx / l) * 0.8 * dt;
        c.z += (dz / l) * 0.8 * dt;
      }
      break;
    }
    case 'grazing':
      if (c.timer <= 0) {
        c.state = 'walking';
        c.toLane = true;
      }
      break;
  }
  if (c.state === 'lying') c.rise = Math.max(0, c.rise - dt / 1.2);
}

/** Cows are mostly seen by day and rest elsewhere when it pours (so lanes are not blocked in a flood). */
export function cowsOut(hour: number, rain: number): boolean {
  return dayWindow(hour, 5, 6, 21, 22) > 0.5 && rain < 0.7;
}
