import { calcReward, pick, rangeInt } from './common';
import type { Bilingual, Rng } from './types';

export type Water = 'tok' | 'jhal' | 'mishti';
export const WATERS: readonly Water[] = ['tok', 'jhal', 'mishti'];
export const WATER_KEYS: Record<string, Water> = {
  Digit1: 'tok',
  Digit2: 'jhal',
  Digit3: 'mishti',
};

export const DURATION = 60;
export const MAX_QUEUE = 4;
export const WIN_EARNINGS = 110;
export const POUR_RATE = 0.5;
const PERFECT = 0.06;
const OK = 0.15;

export interface Customer {
  id: number;
  kind: 'cha' | 'phuchka';
  patience: number;
  maxPatience: number;
  /** Cha: wanted fill level 0..1. */
  target: number;
  /** Phuchka: wanted waters, in order. */
  order: Water[];
  served: number;
  filled: boolean;
  mistakes: number;
}

export type Feedback = { text: Bilingual; good: boolean; money: number } | null;

export function judgePour(level: number, target: number): 'perfect' | 'ok' | 'bad' {
  if (level > 1) return 'bad';
  const e = Math.abs(level - target);
  return e <= PERFECT ? 'perfect' : e <= OK ? 'ok' : 'bad';
}

/** Rush-hour stall: serve the front customer's cha or phuchka before patience runs out. */
export class ChaLogic {
  time = DURATION;
  earnings = 0;
  combo = 0;
  bestCombo = 0;
  servedCount = 0;
  lost = 0;
  queue: Customer[] = [];
  pouring = false;
  level = 0;
  feedback: Feedback = null;
  private feedbackT = 0;
  private nextArrival = 0.5;
  private nextId = 1;
  private spill = false;

  constructor(private readonly rng: Rng) {}

  get done(): boolean {
    return this.time <= 0;
  }
  get won(): boolean {
    return this.earnings >= WIN_EARNINGS;
  }
  get multiplier(): number {
    return 1 + 0.25 * Math.min(this.combo, 4);
  }
  get front(): Customer | undefined {
    return this.queue[0];
  }

  private spawn(): void {
    const kind = this.rng() < 0.5 ? 'cha' : 'phuchka';
    const count = rangeInt(this.rng, 3, 5);
    this.queue.push({
      id: this.nextId++,
      kind,
      patience: kind === 'cha' ? 18 : 22,
      maxPatience: kind === 'cha' ? 18 : 22,
      target: pick(this.rng, [0.55, 0.7, 0.85]),
      order: Array.from({ length: count }, () => pick(this.rng, WATERS)),
      served: 0,
      filled: false,
      mistakes: 0,
    });
  }

  private say(text: Bilingual, good: boolean, money: number): void {
    this.feedback = { text, good, money };
    this.feedbackT = 1.4;
  }

  private pay(base: number, tip: number): void {
    const money = Math.round((base + tip) * this.multiplier);
    this.earnings += money;
    this.combo++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.servedCount++;
    this.queue.shift();
    this.level = 0;
    this.say(
      tip > 0
        ? { bn: `দারুণ! +₹${money}`, en: `Perfect! +₹${money}` }
        : { bn: `ধন্যবাদ! +₹${money}`, en: `Thanks! +₹${money}` },
      true,
      money,
    );
  }

  private fail(why: Bilingual): void {
    this.combo = 0;
    this.say(why, false, 0);
  }

  /** Space (hold) pours; releasing serves the cup. */
  pour(down: boolean): void {
    const c = this.front;
    if (!c || c.kind !== 'cha') {
      this.pouring = false;
      return;
    }
    if (down) {
      this.pouring = true;
      this.spill = false;
    } else if (this.pouring) {
      this.pouring = false;
      this.finishCup();
    }
  }

  private finishCup(): void {
    const c = this.front;
    if (!c || c.kind !== 'cha' || this.level < 0.05) return;
    const verdict = judgePour(this.level, c.target);
    if (verdict === 'perfect') this.pay(10, 5);
    else if (verdict === 'ok') this.pay(10, 0);
    else {
      const over = this.level > 1;
      this.queue.shift();
      this.lost++;
      this.level = 0;
      this.fail(
        over
          ? { bn: 'উপচে পড়ল!', en: 'It overflowed!' }
          : { bn: 'ঠিক মাপ হয়নি', en: 'Wrong amount' },
      );
    }
  }

  fill(): void {
    const c = this.front;
    if (!c || c.kind !== 'phuchka') return;
    if (c.filled) {
      this.mistake(c);
      return;
    }
    c.filled = true;
  }

  water(w: Water): void {
    const c = this.front;
    if (!c || c.kind !== 'phuchka') return;
    if (!c.filled) {
      this.mistake(c);
      return;
    }
    c.filled = false;
    if (c.order[c.served] === w) {
      c.served++;
      if (c.served >= c.order.length) {
        const clean = c.mistakes === 0;
        this.pay(6 * c.order.length, clean ? 5 : 0);
      }
    } else this.mistake(c);
  }

  private mistake(c: Customer): void {
    c.mistakes++;
    c.filled = false;
    c.patience -= 2;
    this.fail({ bn: 'ইশ, ভুল!', en: 'Oops, wrong!' });
  }

  key(code: string, down: boolean): void {
    if (code === 'Space') this.pour(down);
    else if (!down) return;
    else if (code === 'KeyF') this.fill();
    else if (WATER_KEYS[code]) this.water(WATER_KEYS[code]!);
  }

  update(dt: number): void {
    if (this.done) return;
    this.time = Math.max(0, this.time - dt);
    this.feedbackT -= dt;
    if (this.feedbackT <= 0) this.feedback = null;
    this.nextArrival -= dt;
    if (this.nextArrival <= 0) {
      if (this.queue.length < MAX_QUEUE) this.spawn();
      this.nextArrival = 3.5 + this.rng() * 3;
    }
    if (this.pouring && this.front?.kind === 'cha') {
      this.level += POUR_RATE * dt;
      if (this.level > 1.05 && !this.spill) {
        this.spill = true;
        this.pouring = false;
        this.finishCup();
      }
    }
    for (const c of [...this.queue]) {
      c.patience -= dt;
      if (c.patience <= 0) {
        this.queue.splice(this.queue.indexOf(c), 1);
        this.lost++;
        if (c === this.front || this.queue.length === 0) this.level = 0;
        this.fail({ bn: 'খদ্দের রেগে চলে গেল', en: 'A customer left angry' });
      }
    }
    if (this.queue[0]?.kind !== 'cha') {
      this.pouring = false;
      this.level = 0;
    }
  }

  get score(): number {
    return this.earnings;
  }

  summary(): { won: boolean; score: number; reward: number; message: Bilingual } {
    return {
      won: this.won,
      score: this.earnings,
      reward: calcReward([30, 180], this.earnings / 260, this.won),
      message: this.won
        ? {
            bn: `₹${this.earnings} আয়! সেরা কম্বো ×${this.bestCombo}`,
            en: `₹${this.earnings} earned! Best combo x${this.bestCombo}`,
          }
        : {
            bn: `₹${this.earnings} আয়। ₹${WIN_EARNINGS} চাই!`,
            en: `₹${this.earnings} earned. Aim for ₹${WIN_EARNINGS}!`,
          },
    };
  }
}
