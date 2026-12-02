import { calcReward, clamp, lerp } from './common';
import type { Bilingual, Rng } from './types';

export const SKY_TOP = 50;
export const SKY_BOTTOM = 300;
export const KITE_R = 16;
export const STRING_MAX = 100;
export const DURATION = 60;
export const RIVALS = 9;
export const CUTS_TO_WIN = 5;
export const CUT_TIME = 1;
export const STRING_LEN = 120;
export const KITE_MIN_X = 110;
export const KITE_MAX_X = 270;

export interface Rival {
  id: number;
  x: number;
  y: number;
  baseY: number;
  speed: number;
  phase: number;
  /** 0..1 progress of the friendly "bho-kaatta" cut. */
  cut: number;
  state: 'flying' | 'cut' | 'gone';
}

/** Distance from point to segment (exported for tests). */
export function distPointSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

/** Vishwakarma Puja kite flying: steer, tighten to cut rival strings, keep your own. */
export class KiteLogic {
  x = 170;
  y = 170;
  stringHealth = STRING_MAX;
  time = 0;
  cuts = 0;
  tightening = false;
  steer = 0;
  steerX = 0;
  /** Optional absolute target (pointer/touch). */
  target: { x: number; y: number } | null = null;
  rivals: Rival[] = [];
  contact = false;
  private spawnTimes: number[] = [];
  private spawned = 0;
  flung = false;

  constructor(private readonly rng: Rng) {
    for (let i = 0; i < RIVALS; i++) {
      this.spawnTimes.push(2 + (i / RIVALS) * 48 + rng() * 3);
    }
  }

  get done(): boolean {
    return this.flung || this.time >= DURATION;
  }
  get won(): boolean {
    return !this.flung && this.cuts >= CUTS_TO_WIN;
  }
  get score(): number {
    return this.cuts * 50 + Math.round(Math.max(0, this.stringHealth));
  }

  wind(t: number): number {
    return 55 * Math.sin(t * 0.9) + 35 * Math.sin(t * 2.1 + 1);
  }

  /** Line of a rival's trailing string (from its kite backwards). */
  stringOf(r: Rival): [number, number, number, number] {
    return [r.x, r.y, r.x + STRING_LEN, r.y + 12];
  }

  update(dt: number): void {
    if (this.done) return;
    this.time += dt;
    while (this.spawned < RIVALS && this.time >= this.spawnTimes[this.spawned]!) {
      const baseY = SKY_TOP + 20 + this.rng() * (SKY_BOTTOM - SKY_TOP - 40);
      this.rivals.push({
        id: this.spawned,
        x: 700,
        y: baseY,
        baseY,
        speed: 60 + this.rng() * 35,
        phase: this.rng() * 6,
        cut: 0,
        state: 'flying',
      });
      this.spawned++;
    }
    // Steering
    const slow = this.tightening ? 0.5 : 1;
    let dir = this.steer;
    let dirX = this.steerX;
    if (this.target) {
      dir = clamp((this.target.y - this.y) / 25, -1, 1);
      dirX = clamp((this.target.x - this.x) / 25, -1, 1);
    }
    this.y = clamp(this.y + (dir * 170 * slow + this.wind(this.time)) * dt, SKY_TOP, SKY_BOTTOM);
    this.x = clamp(this.x + dirX * 110 * slow * dt, KITE_MIN_X, KITE_MAX_X);

    this.contact = false;
    let damage = 0;
    for (const r of this.rivals) {
      if (r.state === 'cut') {
        r.y += 150 * dt;
        r.x -= 30 * dt;
        if (r.y > 430) r.state = 'gone';
        continue;
      }
      if (r.state !== 'flying') continue;
      r.x -= r.speed * dt;
      r.y = r.baseY + Math.sin(this.time * 1.2 + r.phase) * 20;
      if (r.x < -STRING_LEN - 40) {
        r.state = 'gone';
        continue;
      }
      const [ax, ay, bx, by] = this.stringOf(r);
      const touching = distPointSegment(this.x, this.y, ax, ay, bx, by) < KITE_R;
      if (touching) {
        this.contact = true;
        if (this.tightening) {
          damage += 8 * dt;
          r.cut += dt / CUT_TIME;
          if (r.cut >= 1) {
            r.state = 'cut';
            this.cuts++;
          }
        } else {
          damage += 18 * dt;
        }
      } else r.cut = Math.max(0, r.cut - 0.5 * dt);
    }
    this.stringHealth -= damage;
    if (this.stringHealth <= 0) {
      this.stringHealth = 0;
      this.flung = true;
    }
  }

  key(code: string, down: boolean): void {
    const v = down ? 1 : 0;
    if (code === 'Space') this.tightening = down;
    else if (code === 'ArrowUp' || code === 'KeyW') this.steer = -v;
    else if (code === 'ArrowDown' || code === 'KeyS') this.steer = v;
    else if (code === 'ArrowLeft' || code === 'KeyA') this.steerX = -v;
    else if (code === 'ArrowRight' || code === 'KeyD') this.steerX = v;
    if (down) this.target = null;
  }

  summary(): { won: boolean; score: number; reward: number; message: Bilingual } {
    const frac = (this.cuts / RIVALS) * 0.8 + (this.stringHealth / STRING_MAX) * 0.2;
    return {
      won: this.won,
      score: this.score,
      reward: calcReward([30, 140], lerp(0, 1, frac * 1.3), this.won),
      message: this.flung
        ? { bn: 'সুতো ছিঁড়ে ঘুড়ি উড়ে গেল!', en: 'Your string snapped and the kite flew off!' }
        : this.won
          ? {
              bn: `${this.cuts}টি ঘুড়ি কাটলেন! ভো কাট্টা!`,
              en: `${this.cuts} kites cut! Bho-kaatta!`,
            }
          : {
              bn: `${this.cuts}টি কাটলেন, ${CUTS_TO_WIN}টি চাই।`,
              en: `${this.cuts} cut, you needed ${CUTS_TO_WIN}.`,
            },
    };
  }
}
