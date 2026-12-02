import { calcReward, pick, rangeInt } from './common';
import type { Bilingual, Rng } from './types';

export const STOPS: readonly Bilingual[] = [
  { bn: 'ধর্মতলা', en: 'Dharmatala' },
  { bn: 'পার্ক স্ট্রিট', en: 'Park Street' },
  { bn: 'ভবানীপুর', en: 'Bhowanipore' },
  { bn: 'কালীঘাট', en: 'Kalighat' },
  { bn: 'গড়িয়াহাট', en: 'Gariahat' },
  { bn: 'ঢাকুরিয়া', en: 'Dhakuria' },
  { bn: 'যাদবপুর', en: 'Jadavpur' },
  { bn: 'সন্তোষপুর', en: 'Santoshpur' },
];
export const LAST_STOP = STOPS.length - 1;
export const DENOMS = [1, 2, 5, 10] as const;
export const CHANGE_KEYS: Record<string, number> = {
  Digit1: 1,
  Digit2: 2,
  Digit5: 5,
  Digit0: 10,
};

const DWELL = 3;
const TRAVEL = 4.5;
const READY_AFTER = 0.8;
const SHOUT_WINDOW = 2.5;
const FAST = 4;

export const fareFor = (from: number, to: number): number => 6 + 2 * Math.max(0, to - from - 1);

export function noteFor(fare: number, rng: Rng): number {
  const notes = [10, 20, 50].filter((n) => n >= fare);
  // Mostly the smallest note that covers the fare, sometimes a bigger one.
  return rng() < 0.7 ? notes[0]! : pick(rng, notes);
}

export interface Passenger {
  id: number;
  from: number;
  to: number;
  fare: number;
  note: number;
  state: 'riding' | 'paid' | 'gone';
  boardedAt: number;
  mood: 'ok' | 'upset';
}

export type Phase = 'dwell' | 'travel' | 'over';

/** Conductor on a route: shout stops, collect fares, count out change before they alight. */
export class BusLogic {
  phase: Phase = 'dwell';
  /** Current stop while dwelling, or the next stop while travelling. */
  stop = 0;
  timer = DWELL;
  clock = 0;
  riders: Passenger[] = [];
  tray = 0;
  score = 0;
  served = 0;
  wrong = 0;
  missed = 0;
  called = new Set<number>();
  totalPassengers = 0;
  banner: { text: Bilingual; good: boolean } | null = null;
  private bannerT = 0;
  private boardPlan: Passenger[] = [];
  private readyAt = new Map<number, number>();

  constructor(rng: Rng) {
    let id = 1;
    for (let from = 0; from < LAST_STOP; from++) {
      const n = from === 0 ? 3 : rangeInt(rng, 1, 3);
      for (let k = 0; k < n; k++) {
        const to = rangeInt(rng, from + 1, Math.min(LAST_STOP, from + 4));
        const fare = fareFor(from, to);
        this.boardPlan.push({
          id: id++,
          from,
          to,
          fare,
          note: noteFor(fare, rng),
          state: 'riding',
          boardedAt: 0,
          mood: 'ok',
        });
      }
    }
    this.totalPassengers = this.boardPlan.length;
    this.arriveAt(0);
  }

  get done(): boolean {
    return this.phase === 'over';
  }
  get maxScore(): number {
    return this.totalPassengers * 13 + STOPS.length * 5;
  }
  get won(): boolean {
    return this.score >= this.maxScore * 0.55;
  }

  /** The passenger currently waiting for a ticket and change. */
  get payer(): Passenger | undefined {
    return this.riders.find(
      (p) => p.state === 'riding' && this.clock - (this.readyAt.get(p.id) ?? Infinity) >= 0,
    );
  }

  private say(text: Bilingual, good: boolean): void {
    this.banner = { text, good };
    this.bannerT = 1.4;
  }

  private arriveAt(stop: number): void {
    this.stop = stop;
    this.phase = 'dwell';
    this.timer = DWELL;
    for (const p of this.riders) {
      if (p.to !== stop) continue;
      if (p.state === 'riding') {
        this.missed++;
        this.score -= 8;
        p.mood = 'upset';
        this.say({ bn: 'ভাড়া না দিয়েই নেমে গেল!', en: 'Got off without paying!' }, false);
      }
      p.state = 'gone';
    }
    this.riders = this.riders.filter((p) => p.state !== 'gone');
    for (const p of this.boardPlan.filter((x) => x.from === stop)) {
      p.boardedAt = this.clock;
      this.readyAt.set(p.id, this.clock + READY_AFTER);
      this.riders.push(p);
    }
    this.tray = 0;
  }

  /** True during the shout window before an arrival. */
  get canShout(): boolean {
    return this.phase === 'travel' && this.timer <= SHOUT_WINDOW && !this.called.has(this.stop);
  }

  /** "Aro egiye jan, dada!" with the stop name, when approaching a stop. */
  shout(): boolean {
    if (!this.canShout) {
      if (this.phase === 'travel')
        this.say({ bn: 'এখনই নয়, স্টপ আসুক!', en: 'Not yet, wait for the stop!' }, false);
      return false;
    }
    this.called.add(this.stop);
    this.score += 5;
    this.say({ bn: `${STOPS[this.stop]!.bn}! আরো এগিয়ে যান দাদা!`, en: 'Stop called!' }, true);
    return true;
  }

  addChange(v: number): void {
    this.tray = Math.min(99, this.tray + v);
  }
  clearChange(): void {
    this.tray = 0;
  }

  /** Hand over the tray as change to the current payer. */
  giveChange(): 'none' | 'ok' | 'wrong' {
    const p = this.payer;
    if (!p) return 'none';
    const change = p.note - p.fare;
    if (this.tray === change) {
      const fast = this.clock - (this.readyAt.get(p.id) ?? this.clock) <= FAST;
      this.score += 10 + (fast ? 3 : 0);
      this.served++;
      p.state = 'paid';
      this.tray = 0;
      this.say({ bn: 'ঠিক আছে, ধন্যবাদ!', en: fast ? 'Thanks! Quick service!' : 'Thanks!' }, true);
      return 'ok';
    }
    const short = this.tray < change;
    this.wrong++;
    this.score -= 3;
    this.tray = 0;
    this.say(
      short
        ? { bn: 'খুচরো কম দিলেন!', en: 'Not enough change!' }
        : { bn: 'বেশি খুচরো দিলেন!', en: 'Too much change!' },
      false,
    );
    return 'wrong';
  }

  key(code: string, down: boolean): void {
    if (!down) return;
    if (code === 'Space' || code === 'KeyS') this.shout();
    else if (code === 'Enter') this.giveChange();
    else if (code === 'Backspace' || code === 'KeyC') this.clearChange();
    else if (CHANGE_KEYS[code]) this.addChange(CHANGE_KEYS[code]!);
  }

  update(dt: number): void {
    if (this.done) return;
    this.clock += dt;
    this.bannerT -= dt;
    if (this.bannerT <= 0) this.banner = null;
    this.timer -= dt;
    if (this.timer > 0) return;
    if (this.phase === 'dwell') {
      if (this.stop >= LAST_STOP) {
        this.phase = 'over';
        return;
      }
      this.stop++;
      this.phase = 'travel';
      this.timer = TRAVEL;
    } else if (this.phase === 'travel') {
      // Arrival at this.stop; the last stop ends the run after a short dwell.
      this.arriveAt(this.stop);
    }
  }

  summary(): { won: boolean; score: number; reward: number; message: Bilingual } {
    const frac = Math.max(0, this.score) / this.maxScore;
    return {
      won: this.won,
      score: this.score,
      reward: calcReward([30, 160], frac, this.won),
      message: this.won
        ? {
            bn: `${this.served}জনের ভাড়া মিটল, ${this.called.size}টি স্টপ ডাকলেন!`,
            en: `${this.served} fares collected, ${this.called.size} stops called!`,
          }
        : {
            bn: `${this.served}জনের ভাড়া, ${this.missed}জন না দিয়ে নামল। আবার চেষ্টা করুন।`,
            en: `${this.served} fares, ${this.missed} escaped without paying. Try again.`,
          },
    };
  }
}
