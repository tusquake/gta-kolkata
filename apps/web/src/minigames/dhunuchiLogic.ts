import { calcReward } from './common';
import type { Bilingual, Rng } from './types';

export const LANES = 4;
export const LANE_KEYS: readonly string[] = ['KeyD', 'KeyF', 'KeyJ', 'KeyK'];
export const BPM_START = 70;
export const BPM_END = 140;
export const CHART_LENGTH = 46;
export const LEAD = 1.3;
export const PERFECT_WIN = 0.07;
export const GOOD_WIN = 0.14;
export const MISS_AFTER = 0.18;
export const WIN_ACCURACY = 0.55;

export type Judgement = 'perfect' | 'good' | 'miss';
export interface Note {
  time: number;
  lane: number;
  result: Judgement | null;
}
export interface BeatInfo {
  index: number;
  bpm: number;
  time: number;
}

export const bpmAt = (t: number): number =>
  BPM_START + (BPM_END - BPM_START) * Math.min(1, Math.max(0, (t - 1.5) / (CHART_LENGTH - 1.5)));

/** Durga Puja aarti rhythm: notes fall onto a hit line on a beat that speeds up. */
export class DhunuchiLogic {
  clock = 0;
  readonly notes: Note[] = [];
  /** Absolute times of every beat (the audio hook follows these). */
  readonly beats: number[] = [];
  score = 0;
  combo = 0;
  bestCombo = 0;
  perfect = 0;
  good = 0;
  missed = 0;
  lastJudgement: { j: Judgement; lane: number; t: number } | null = null;
  private nextBeat = 0;
  private listeners = new Set<(b: BeatInfo) => void>();

  constructor(rng: Rng) {
    let t = 1.5;
    let prevLane = -1;
    while (t < CHART_LENGTH) {
      this.beats.push(t);
      let lane = Math.floor(rng() * LANES);
      if (lane === prevLane && rng() < 0.5) lane = (lane + 1 + Math.floor(rng() * 3)) % LANES;
      prevLane = lane;
      this.notes.push({ time: t, lane, result: null });
      const period = 60 / bpmAt(t);
      if (bpmAt(t) > 95 && rng() < 0.35) {
        const l2 = (lane + 1 + Math.floor(rng() * 3)) % LANES;
        this.notes.push({ time: t + period / 2, lane: l2, result: null });
      }
      t += period;
    }
  }

  /** Subscribe to every beat; returns an unsubscribe function. */
  onBeat(cb: (b: BeatInfo) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  get bpm(): number {
    return bpmAt(this.clock);
  }
  get done(): boolean {
    return this.clock > CHART_LENGTH + 1;
  }
  get accuracy(): number {
    return (this.perfect + this.good * 0.6) / this.notes.length;
  }
  get won(): boolean {
    return this.accuracy >= WIN_ACCURACY;
  }
  get multiplier(): number {
    return Math.min(2, 1 + Math.floor(this.combo / 10) * 0.1);
  }

  press(lane: number): Judgement | null {
    let best: Note | null = null;
    for (const n of this.notes) {
      if (n.lane !== lane || n.result) continue;
      const d = Math.abs(n.time - this.clock);
      if (d <= MISS_AFTER && (!best || d < Math.abs(best.time - this.clock))) best = n;
    }
    if (!best) return null;
    const d = Math.abs(best.time - this.clock);
    const j: Judgement = d <= PERFECT_WIN ? 'perfect' : d <= GOOD_WIN ? 'good' : 'miss';
    this.apply(best, j);
    return j;
  }

  private apply(n: Note, j: Judgement): void {
    n.result = j;
    this.lastJudgement = { j, lane: n.lane, t: this.clock };
    if (j === 'miss') {
      this.missed++;
      this.combo = 0;
      return;
    }
    if (j === 'perfect') this.perfect++;
    else this.good++;
    this.combo++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.score += Math.round((j === 'perfect' ? 100 : 60) * this.multiplier);
  }

  key(code: string, down: boolean): void {
    if (!down) return;
    const lane = LANE_KEYS.indexOf(code);
    if (lane >= 0) this.press(lane);
  }

  update(dt: number): void {
    this.clock += dt;
    while (this.nextBeat < this.beats.length && this.beats[this.nextBeat]! <= this.clock) {
      const info = {
        index: this.nextBeat,
        bpm: bpmAt(this.beats[this.nextBeat]!),
        time: this.beats[this.nextBeat]!,
      };
      this.nextBeat++;
      for (const cb of this.listeners) cb(info);
    }
    for (const n of this.notes) {
      if (!n.result && this.clock > n.time + MISS_AFTER) this.apply(n, 'miss');
    }
  }

  summary(): { won: boolean; score: number; reward: number; message: Bilingual } {
    const pct = Math.round(this.accuracy * 100);
    return {
      won: this.won,
      score: this.score,
      reward: calcReward([40, 150], this.accuracy, this.won),
      message: this.won
        ? {
            bn: `${pct}% নিখুঁত! মা দুর্গা খুশি। সেরা কম্বো ${this.bestCombo}`,
            en: `${pct}% accuracy! Ma Durga is pleased. Best combo ${this.bestCombo}`,
          }
        : {
            bn: `${pct}% ঠিক। ছন্দে আরেকটু মন দিন!`,
            en: `${pct}% accuracy. Stay with the beat a little more!`,
          },
    };
  }
}
