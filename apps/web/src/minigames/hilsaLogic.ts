import { calcReward, clamp } from './common';
import type { Bilingual, Rng } from './types';

export const ROUNDS = 6;
export const MIN_G = 400;
export const MAX_G = 2200;
export const CUE_WINDOW = 1;
export const HINT_TIME = 1.4;
export const GUESS_TIME = 12;
const RESULT_TIME = 1.8;
export const WIN_SCORE = 330;

export type HilsaPhase = 'wait' | 'cue' | 'hint' | 'guess' | 'result' | 'over';

export interface RoundResult {
  weight: number;
  guess: number;
  quality: number;
  points: number;
}

/** Grab quality from the reaction time; false starts make the fish slippery. */
export function grabQuality(reaction: number, falseStarts: number): number {
  return clamp(1 - reaction / 0.9 - 0.2 * falseStarts, 0, 1);
}

/** Points for a round: closeness of the estimate (80) plus grab quality (20). */
export function roundPoints(weight: number, guess: number, quality: number): number {
  const closeness = clamp(1 - Math.abs(guess - weight) / 400, 0, 1);
  return Math.round(closeness * 80 + quality * 20);
}

/** Hilsa market: grab the fish on the cue, read the wobbling scale, guess the weight. */
export class HilsaLogic {
  phase: HilsaPhase = 'wait';
  round = 0;
  weight = 1000;
  quality = 0;
  guess = 1000;
  hint: number[] = [];
  results: RoundResult[] = [];
  falseStarts = 0;
  t = 0;
  private waitFor = 1;

  constructor(private readonly rng: Rng) {
    this.beginRound();
  }

  get done(): boolean {
    return this.phase === 'over';
  }
  get score(): number {
    return this.results.reduce((a, r) => a + r.points, 0);
  }
  get won(): boolean {
    return this.score >= WIN_SCORE;
  }

  private beginRound(): void {
    this.weight = 500 + Math.round((this.rng() * 1500) / 10) * 10;
    this.waitFor = 0.8 + this.rng() * 1.7;
    this.falseStarts = 0;
    this.quality = 0;
    this.hint = [];
    this.phase = 'wait';
    this.t = 0;
  }

  /** Space / tap: grab the fish. */
  grab(): void {
    if (this.phase === 'wait') {
      this.falseStarts++;
      this.waitFor += 0.8;
    } else if (this.phase === 'cue') {
      this.setGrab(this.t);
    }
  }

  private setGrab(reaction: number): void {
    this.quality = grabQuality(reaction, this.falseStarts);
    const noise = 40 + (1 - this.quality) * 300;
    this.hint = Array.from({ length: 8 }, () =>
      Math.round(this.weight + (this.rng() * 2 - 1) * noise),
    );
    this.phase = 'hint';
    this.t = 0;
  }

  adjust(delta: number): void {
    if (this.phase === 'guess') this.guess = clamp(this.guess + delta, MIN_G, MAX_G);
  }
  setGuess(g: number): void {
    if (this.phase === 'guess') this.guess = clamp(Math.round(g / 10) * 10, MIN_G, MAX_G);
  }

  confirm(): void {
    if (this.phase !== 'guess') return;
    this.results.push({
      weight: this.weight,
      guess: this.guess,
      quality: this.quality,
      points: roundPoints(this.weight, this.guess, this.quality),
    });
    this.phase = 'result';
    this.t = 0;
  }

  /** The hint reading shown at the current moment of the hint phase. */
  get hintNow(): number | null {
    if (this.phase !== 'hint' || !this.hint.length) return null;
    return this.hint[
      Math.min(this.hint.length - 1, Math.floor((this.t / HINT_TIME) * this.hint.length))
    ]!;
  }

  update(dt: number): void {
    this.t += dt;
    switch (this.phase) {
      case 'wait':
        if (this.t >= this.waitFor) {
          this.phase = 'cue';
          this.t = 0;
        }
        break;
      case 'cue':
        if (this.t >= CUE_WINDOW) this.setGrab(CUE_WINDOW + 1);
        break;
      case 'hint':
        if (this.t >= HINT_TIME) {
          this.phase = 'guess';
          this.t = 0;
        }
        break;
      case 'guess':
        if (this.t >= GUESS_TIME) this.confirm();
        break;
      case 'result':
        if (this.t >= RESULT_TIME) {
          this.round++;
          if (this.round >= ROUNDS) this.phase = 'over';
          else this.beginRound();
        }
        break;
      default:
    }
  }

  summary(): { won: boolean; score: number; reward: number; message: Bilingual } {
    const frac = this.score / (ROUNDS * 100);
    return {
      won: this.won,
      score: this.score,
      reward: calcReward([30, 130], frac, this.won),
      message: this.won
        ? {
            bn: `${this.score} পয়েন্ট! আপনার চোখ আর হাত দুটোই পাকা মাছওয়ালার মতো!`,
            en: `${this.score} points! Eyes and hands like a seasoned fishmonger!`,
          }
        : {
            bn: `${this.score} পয়েন্ট। ওজনের আন্দাজ আরেকটু পাকা করুন!`,
            en: `${this.score} points. Sharpen that weight sense!`,
          },
    };
  }
}
