import { calcReward, clamp } from './common';
import type { Bilingual } from './types';

export const BOARD = 380;
export const POCKET_R = 24;
export const COIN_R = 10;
export const STRIKER_R = 13;
export const BASE_Y = BOARD - 48;
export const TIME_LIMIT = 90;
export const WIN_SCORE = 6;
const FRICTION = 2.2;
const REST = 5;
const WALL_E = 0.75;
const HIT_E = 0.92;
const MAX_SPEED = 950;
const SUB = 1 / 120;

export type DiscKind = 'striker' | 'queen' | 'white' | 'black';
export interface Disc {
  kind: DiscKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  m: number;
  alive: boolean;
}

export const COIN_POINTS: Record<Exclude<DiscKind, 'striker'>, number> = {
  queen: 3,
  white: 1,
  black: 1,
};
export const TOTAL_POINTS = 3 + 8;

const mk = (kind: DiscKind, x: number, y: number): Disc => ({
  kind,
  x,
  y,
  vx: 0,
  vy: 0,
  r: kind === 'striker' ? STRIKER_R : COIN_R,
  m: kind === 'striker' ? 2.2 : 1,
  alive: true,
});

const POCKETS: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [BOARD, 0],
  [0, BOARD],
  [BOARD, BOARD],
];

/** Simplified top-down carrom: flick the striker, clear the board before time runs out. */
export class CarromLogic {
  phase: 'place' | 'moving' | 'over' = 'place';
  readonly striker: Disc = mk('striker', BOARD / 2, BASE_Y);
  readonly coins: Disc[] = [];
  /** Radians; -PI/2 points straight up the board. */
  aimAngle = -Math.PI / 2;
  power = 0.6;
  score = 0;
  shots = 0;
  fouls = 0;
  timeLeft = TIME_LIMIT;
  lastEvent: 'none' | 'pocket' | 'foul' | 'miss' = 'none';
  private pocketedThisShot: Disc[] = [];
  private strikerPocketed = false;

  constructor() {
    this.coins.push(mk('queen', BOARD / 2, BOARD / 2));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      this.coins.push(
        mk(i % 2 ? 'black' : 'white', BOARD / 2 + Math.cos(a) * 27, BOARD / 2 + Math.sin(a) * 27),
      );
    }
  }

  get done(): boolean {
    return this.phase === 'over';
  }
  get cleared(): boolean {
    return this.coins.every((c) => !c.alive);
  }
  get won(): boolean {
    return this.cleared || this.score >= WIN_SCORE;
  }
  get remaining(): number {
    return this.coins.filter((c) => c.alive).length;
  }

  moveStriker(x: number): void {
    if (this.phase !== 'place') return;
    this.striker.x = clamp(x, 60, BOARD - 60);
  }

  /** True when the striker would overlap a coin at its current spot. */
  placeBlocked(): boolean {
    return this.coins.some(
      (c) => c.alive && Math.hypot(c.x - this.striker.x, c.y - this.striker.y) < c.r + STRIKER_R,
    );
  }

  setAim(angle: number, power: number): void {
    // Only forward flicks (upwards, with a little sideways allowance).
    this.aimAngle = clamp(angle, -Math.PI + 0.12, -0.12);
    this.power = clamp(power, 0.05, 1);
  }

  flick(): boolean {
    if (this.phase !== 'place' || this.placeBlocked()) return false;
    const speed = 220 + (MAX_SPEED - 220) * this.power;
    this.striker.vx = Math.cos(this.aimAngle) * speed;
    this.striker.vy = Math.sin(this.aimAngle) * speed;
    this.phase = 'moving';
    this.shots++;
    this.pocketedThisShot = [];
    this.strikerPocketed = false;
    this.lastEvent = 'miss';
    return true;
  }

  private discs(): Disc[] {
    return [this.striker, ...this.coins].filter((d) => d.alive);
  }

  /** One physics substep. */
  private physics(dt: number): void {
    const ds = this.discs();
    const damp = Math.exp(-FRICTION * dt);
    for (const d of ds) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= damp;
      d.vy *= damp;
      if (Math.hypot(d.vx, d.vy) < REST) {
        d.vx = 0;
        d.vy = 0;
      }
      if (d.x < d.r) {
        d.x = d.r;
        d.vx = Math.abs(d.vx) * WALL_E;
      } else if (d.x > BOARD - d.r) {
        d.x = BOARD - d.r;
        d.vx = -Math.abs(d.vx) * WALL_E;
      }
      if (d.y < d.r) {
        d.y = d.r;
        d.vy = Math.abs(d.vy) * WALL_E;
      } else if (d.y > BOARD - d.r) {
        d.y = BOARD - d.r;
        d.vy = -Math.abs(d.vy) * WALL_E;
      }
    }
    for (let i = 0; i < ds.length; i++) {
      for (let j = i + 1; j < ds.length; j++) this.collide(ds[i]!, ds[j]!);
    }
    for (const d of ds) {
      for (const [px, py] of POCKETS) {
        if (Math.hypot(d.x - px, d.y - py) < POCKET_R) {
          d.alive = false;
          d.vx = d.vy = 0;
          if (d.kind === 'striker') this.strikerPocketed = true;
          else this.pocketedThisShot.push(d);
          break;
        }
      }
    }
  }

  private collide(a: Disc, b: Disc): void {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    const min = a.r + b.r;
    if (dist >= min || dist === 0) return;
    const nx = dx / dist;
    const ny = dy / dist;
    const overlap = min - dist;
    const tm = a.m + b.m;
    a.x -= nx * overlap * (b.m / tm);
    a.y -= ny * overlap * (b.m / tm);
    b.x += nx * overlap * (a.m / tm);
    b.y += ny * overlap * (a.m / tm);
    const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (rv > 0) return;
    const j = (-(1 + HIT_E) * rv) / (1 / a.m + 1 / b.m);
    a.vx -= (j * nx) / a.m;
    a.vy -= (j * ny) / a.m;
    b.vx += (j * nx) / b.m;
    b.vy += (j * ny) / b.m;
  }

  private settled(): boolean {
    return this.discs().every((d) => d.vx === 0 && d.vy === 0);
  }

  update(dt: number): void {
    if (this.phase === 'over') return;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.phase === 'moving') {
      let left = dt;
      while (left > 1e-9) {
        const h = Math.min(SUB, left);
        this.physics(h);
        left -= h;
      }
      if (this.settled()) this.endShot();
    }
    if (this.timeLeft <= 0 || this.cleared) this.phase = 'over';
  }

  private endShot(): void {
    for (const c of this.pocketedThisShot)
      this.score += COIN_POINTS[c.kind as 'queen' | 'white' | 'black'];
    if (this.strikerPocketed) {
      this.score = Math.max(0, this.score - 1);
      this.fouls++;
      this.lastEvent = 'foul';
      this.striker.alive = true;
    } else if (this.pocketedThisShot.length) this.lastEvent = 'pocket';
    this.striker.alive = true;
    this.striker.x = clamp(this.striker.x, 60, BOARD - 60);
    this.striker.y = BASE_Y;
    this.striker.vx = this.striker.vy = 0;
    // If a coin sits on the baseline spot, slide the striker to the nearest free place.
    for (let k = 0; this.placeBlocked() && k < 40; k++) {
      this.striker.x = 60 + ((this.striker.x - 60 + 17) % (BOARD - 120));
    }
    this.phase = this.timeLeft > 0 && !this.cleared ? 'place' : 'over';
  }

  summary(): { won: boolean; score: number; reward: number; message: Bilingual } {
    const frac = this.cleared ? 1 : this.score / TOTAL_POINTS;
    return {
      won: this.won,
      score: this.score,
      reward: calcReward([30, 140], frac, this.won),
      message: this.cleared
        ? { bn: 'বোর্ড সাফ! চমৎকার!', en: 'Board cleared! Wonderful!' }
        : this.won
          ? {
              bn: `${this.score} পয়েন্ট! দারুণ খেলা!`,
              en: `${this.score} points! Lovely game!`,
            }
          : {
              bn: `${this.score} পয়েন্ট। ${WIN_SCORE} দরকার ছিল।`,
              en: `${this.score} points. You needed ${WIN_SCORE}.`,
            },
    };
  }
}
