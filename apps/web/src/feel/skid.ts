/**
 * FL02: tyre slip, skid-mark ring buffer, tyre-smoke particles and the squeal recipe. All pure
 * (typed arrays, no three.js, no audio) so it is unit-tested; feel/skidMarks.ts draws it.
 */
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Slip at or above this makes noise, marks and smoke. */
export const SKID_THRESHOLD = 0.28;

export interface SlipInput {
  /** Velocity along the body's right axis (m/s). */
  lateral: number;
  /** Signed velocity along the body's forward axis (m/s). */
  forward: number;
  /** Pedal: +1 accelerate, -1 reverse/brake. */
  throttle: number;
  handbrake: boolean;
  /** False when the wheels are off the ground. */
  grounded: boolean;
}

/**
 * 0..1 how hard the tyres are fighting the road: sideways sliding at speed, a hard stop from
 * speed (pedal opposite to travel) or a handbrake turn.
 */
export function slipAmount(i: SlipInput): number {
  if (!i.grounded) return 0;
  const speed = Math.hypot(i.lateral, i.forward);
  if (speed < 4) return 0;
  const side = clamp((Math.abs(i.lateral) - 1.6) / 5, 0, 1) * clamp(speed / 7, 0, 1);
  const hardBrake =
    i.throttle * i.forward < -0.4 && Math.abs(i.forward) > 9
      ? clamp((Math.abs(i.forward) - 9) / 14, 0, 1) * 0.85
      : 0;
  const hand = i.handbrake && speed > 6 ? clamp((speed - 6) / 10, 0, 1) * 0.8 : 0;
  return Math.max(side, hardBrake, hand);
}

export interface SquealParams {
  gain: number;
  freq: number;
  q: number;
}

/** Squeal voice for a slip: silent below the threshold, louder and slightly higher with slip. */
export function squealParams(slip: number, speed: number, calm = false): SquealParams {
  if (slip < SKID_THRESHOLD) return { gain: 0, freq: 700, q: 6 };
  const k = clamp((slip - SKID_THRESHOLD) / (1 - SKID_THRESHOLD), 0, 1);
  return {
    gain: (0.03 + 0.17 * k) * (calm ? 0.5 : 1),
    freq: clamp(640 + speed * 13 + k * 120, 600, 1350),
    q: 5 + k * 5,
  };
}

/** Seconds a mark stays visible: dry marks linger, wet ones wash out quicker. */
export const SKID_LIFE_DRY = 40;
export const SKID_LIFE_WET = 12;

/** Opacity of a mark: dark on dry roads, subtle on wet ones, fading linearly to nothing. */
export function skidAlpha(strength: number, age: number, wet: number): number {
  const life = SKID_LIFE_DRY + (SKID_LIFE_WET - SKID_LIFE_DRY) * clamp(wet, 0, 1);
  const base = 0.62 * (1 - 0.65 * clamp(wet, 0, 1));
  return clamp(strength, 0, 1) * base * clamp(1 - age / life, 0, 1);
}

export const SKID_CAPACITY = 400;

/** Fixed-size ring buffer of tyre-mark segments; the oldest is overwritten when full. */
export class SkidBuffer {
  readonly ax: Float32Array;
  readonly az: Float32Array;
  readonly bx: Float32Array;
  readonly bz: Float32Array;
  readonly y: Float32Array;
  readonly width: Float32Array;
  readonly strength: Float32Array;
  readonly birth: Float32Array;
  private head = 0;
  private filled = 0;
  /** Bumped on every push, so the renderer knows when to rebuild. */
  version = 0;

  constructor(readonly capacity = SKID_CAPACITY) {
    const f = () => new Float32Array(capacity);
    this.ax = f();
    this.az = f();
    this.bx = f();
    this.bz = f();
    this.y = f();
    this.width = f();
    this.strength = f();
    this.birth = f();
  }

  get count(): number {
    return this.filled;
  }

  push(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    y: number,
    width: number,
    strength: number,
    now: number,
  ): void {
    const i = this.head;
    this.ax[i] = ax;
    this.az[i] = az;
    this.bx[i] = bx;
    this.bz[i] = bz;
    this.y[i] = y;
    this.width[i] = width;
    this.strength[i] = strength;
    this.birth[i] = now;
    this.head = (i + 1) % this.capacity;
    this.filled = Math.min(this.capacity, this.filled + 1);
    this.version++;
  }

  /** Slot indices from oldest to newest. */
  slot(n: number): number {
    return (this.head - this.filled + n + this.capacity * 2) % this.capacity;
  }

  clear(): void {
    this.head = 0;
    this.filled = 0;
    this.version++;
  }
}

/**
 * Remembers where each wheel last touched down so consecutive frames join into a strip. Returns
 * true and fills the buffer when the wheel moved a sensible distance while slipping.
 */
export class WheelTrail {
  private readonly lx: number[] = [];
  private readonly lz: number[] = [];
  private readonly has: boolean[] = [];

  /** `slip` below the threshold ends the trail so the next skid starts fresh. */
  track(
    buf: SkidBuffer,
    wheel: number,
    x: number,
    y: number,
    z: number,
    slip: number,
    width: number,
    now: number,
  ): boolean {
    if (slip < SKID_THRESHOLD) {
      this.has[wheel] = false;
      return false;
    }
    let drew = false;
    if (this.has[wheel]) {
      const d = Math.hypot(x - this.lx[wheel]!, z - this.lz[wheel]!);
      if (d > 0.35 && d < 4) {
        buf.push(this.lx[wheel]!, this.lz[wheel]!, x, z, y, width, clamp(slip, 0, 1), now);
        drew = true;
      } else if (d >= 4) this.has[wheel] = false; // teleport/respawn: break the strip
      if (d <= 0.35) return false; // keep the older anchor until we have moved enough
    }
    this.lx[wheel] = x;
    this.lz[wheel] = z;
    this.has[wheel] = true;
    return drew;
  }

  reset(): void {
    this.has.length = 0;
  }
}

/** Tyre smoke: a small pool of rising, growing, fading puffs. */
export class Puffs {
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly z: Float32Array;
  readonly vx: Float32Array;
  readonly vy: Float32Array;
  readonly vz: Float32Array;
  readonly age: Float32Array;
  readonly life: Float32Array;
  readonly size: Float32Array;
  readonly shade: Float32Array;
  private next = 0;

  constructor(readonly capacity = 40) {
    const f = () => new Float32Array(capacity);
    this.x = f();
    this.y = f();
    this.z = f();
    this.vx = f();
    this.vy = f();
    this.vz = f();
    this.age = f();
    this.life = f();
    this.size = f();
    this.shade = f();
    this.life.fill(0);
  }

  /** Spawns a puff (recycles the oldest slot). `shade` 0 = white tyre smoke, 1 = dark engine smoke. */
  emit(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    size: number,
    shade = 0,
  ): void {
    const i = this.next;
    this.next = (i + 1) % this.capacity;
    this.x[i] = x;
    this.y[i] = y;
    this.z[i] = z;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.vz[i] = vz;
    this.age[i] = 0;
    this.life[i] = life;
    this.size[i] = size;
    this.shade[i] = shade;
  }

  alive(i: number): boolean {
    return this.age[i]! < this.life[i]!;
  }

  /** 0..1 of the puff's life used. */
  progress(i: number): number {
    return this.life[i]! > 0 ? clamp(this.age[i]! / this.life[i]!, 0, 1) : 1;
  }

  update(dt: number): void {
    for (let i = 0; i < this.capacity; i++) {
      if (!this.alive(i)) continue;
      this.age[i]! += dt;
      this.x[i]! += this.vx[i]! * dt;
      this.y[i]! += this.vy[i]! * dt;
      this.z[i]! += this.vz[i]! * dt;
    }
  }

  get aliveCount(): number {
    let n = 0;
    for (let i = 0; i < this.capacity; i++) if (this.alive(i)) n++;
    return n;
  }
}
