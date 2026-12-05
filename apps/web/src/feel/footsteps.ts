/**
 * FL01: stride timing and per-surface footstep voices. The timing, level and voice-limit logic is
 * pure; the synthesis uses only Web Audio noise bursts and short oscillators (no sample files).
 */
import type { Surface } from './surface';

/** Distance per stride (one foot) in metres. */
export const WALK_STRIDE = 0.78;
export const RUN_STRIDE = 1.15;
/** Below this ground speed (m/s) the player is standing, no steps. */
export const MIN_STEP_SPEED = 0.6;
/** Above this speed the stride is a run. */
export const RUN_SPEED_THRESHOLD = 4.2;

export function strideLength(speed: number): number {
  return speed >= RUN_SPEED_THRESHOLD ? RUN_STRIDE : WALK_STRIDE;
}

/** Seconds between footfalls at a ground speed, or Infinity when standing still. */
export function stepInterval(speed: number): number {
  if (!(speed >= MIN_STEP_SPEED)) return Infinity;
  return strideLength(speed) / speed;
}

/** Accumulates distance and reports footfalls; alternates left and right. */
export class StrideClock {
  private travelled = 0;
  private foot = 0;

  /** Returns -1 for no step, else 0 (left) or 1 (right). */
  advance(dt: number, speed: number, grounded: boolean): -1 | 0 | 1 {
    if (!grounded || !(speed >= MIN_STEP_SPEED)) {
      // Standing: keep half a stride banked so the first step lands promptly.
      this.travelled = Math.min(this.travelled, WALK_STRIDE * 0.5);
      return -1;
    }
    this.travelled += speed * dt;
    const len = strideLength(speed);
    if (this.travelled < len) return -1;
    this.travelled -= len;
    if (this.travelled > len) this.travelled = 0; // a huge dt must not machine-gun steps
    this.foot = this.foot === 0 ? 1 : 0;
    return this.foot as 0 | 1;
  }
}

/** Base loudness per surface (0..1). */
export const SURFACE_LEVEL: Readonly<Record<Surface, number>> = {
  asphalt: 0.55,
  stone: 0.7,
  grass: 0.3,
  earth: 0.42,
  wood: 0.85,
  puddle: 0.75,
};

export interface FootstepContext {
  surface: Surface;
  speed: number;
  calm: boolean;
  sacred: boolean;
}

/** Final loudness: running is louder, Calm mode halves it, sacred places are near silent. */
export function footstepGain(c: FootstepContext): number {
  const run = c.speed >= RUN_SPEED_THRESHOLD ? 1.25 : 0.85;
  return SURFACE_LEVEL[c.surface] * run * 0.22 * (c.calm ? 0.5 : 1) * (c.sacred ? 0.4 : 1);
}

/** Bounded set of concurrently sounding one-shots (voice stealing = refusing new ones). */
export class VoiceLimiter {
  private readonly ends: number[] = [];
  constructor(readonly max: number) {}

  /** True if a sound lasting `duration` seconds may start at `now`; records it. */
  tryAcquire(now: number, duration: number): boolean {
    let w = 0;
    for (let i = 0; i < this.ends.length; i++)
      if (this.ends[i]! > now) this.ends[w++] = this.ends[i]!;
    this.ends.length = w;
    if (this.ends.length >= this.max) return false;
    this.ends.push(now + duration);
    return true;
  }

  get active(): number {
    return this.ends.length;
  }
}

/** Filter/envelope recipe of one surface (pure data, testable). */
export interface StepVoice {
  /** 'lowpass' | 'bandpass' | 'highpass' filter on the noise burst. */
  type: BiquadFilterType;
  freq: number;
  q: number;
  attack: number;
  decay: number;
  /** Optional low thump (Hz) under the noise: wood boards and stone heels ring. */
  thumpHz: number;
  thumpGain: number;
  /** Optional high tick (heel on stone). */
  tick: number;
}

export const STEP_VOICES: Readonly<Record<Surface, StepVoice>> = {
  asphalt: {
    type: 'lowpass',
    freq: 1500,
    q: 0.7,
    attack: 0.002,
    decay: 0.07,
    thumpHz: 0,
    thumpGain: 0,
    tick: 0.1,
  },
  stone: {
    type: 'bandpass',
    freq: 2600,
    q: 1.1,
    attack: 0.001,
    decay: 0.06,
    thumpHz: 0,
    thumpGain: 0,
    tick: 0.5,
  },
  grass: {
    type: 'lowpass',
    freq: 650,
    q: 0.5,
    attack: 0.012,
    decay: 0.12,
    thumpHz: 0,
    thumpGain: 0,
    tick: 0,
  },
  earth: {
    type: 'bandpass',
    freq: 950,
    q: 0.8,
    attack: 0.006,
    decay: 0.09,
    thumpHz: 0,
    thumpGain: 0,
    tick: 0,
  },
  wood: {
    type: 'bandpass',
    freq: 520,
    q: 2.2,
    attack: 0.002,
    decay: 0.12,
    thumpHz: 130,
    thumpGain: 0.8,
    tick: 0.15,
  },
  puddle: {
    type: 'bandpass',
    freq: 1800,
    q: 0.9,
    attack: 0.004,
    decay: 0.2,
    thumpHz: 0,
    thumpGain: 0,
    tick: 0,
  },
};

/** Longest footstep sound, for the voice limiter. */
export const STEP_MAX_DURATION = 0.3;

/** One footfall. `pan` -0.3..0.3 alternates feet. Creates a handful of short-lived nodes. */
export function playFootstep(
  ctx: BaseAudioContext,
  out: AudioNode,
  noise: AudioBuffer,
  surface: Surface,
  gain: number,
  pan: number,
  t = ctx.currentTime,
): void {
  if (gain <= 0.002) return;
  const v = STEP_VOICES[surface];
  const src = ctx.createBufferSource();
  src.buffer = noise;
  // Random offset into the shared noise buffer: no two steps sound identical.
  const offset = Math.random() * Math.max(0, noise.duration - 0.5);
  const f = ctx.createBiquadFilter();
  f.type = v.type;
  f.frequency.value = v.freq * (0.9 + Math.random() * 0.2);
  f.Q.value = v.q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + v.attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + v.attack + v.decay);
  const p = ctx.createStereoPanner();
  p.pan.value = pan;
  src.connect(f).connect(g).connect(p).connect(out);
  src.start(t, offset, v.attack + v.decay + 0.05);

  if (v.thumpHz > 0) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(v.thumpHz * 1.4, t);
    o.frequency.exponentialRampToValueAtTime(v.thumpHz, t + 0.05);
    const og = ctx.createGain();
    og.gain.setValueAtTime(gain * v.thumpGain, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(og).connect(p);
    o.start(t);
    o.stop(t + 0.16);
  }
  if (v.tick > 0) {
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = 3100 + Math.random() * 500;
    const og = ctx.createGain();
    og.gain.setValueAtTime(gain * v.tick, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.025);
    o.connect(og).connect(p);
    o.start(t);
    o.stop(t + 0.03);
  }
}
