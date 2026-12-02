import { calcReward, pick } from './common';
import type { Bilingual, Rng } from './types';

export type DeliveryKind = 'medium' | 'fast' | 'slow' | 'yorker' | 'bouncer' | 'wide';
export type CricketPhase = 'wait' | 'bowl' | 'result' | 'over';
export type BallResult =
  | { kind: 'runs'; runs: number; quality: 'six' | 'four' | 'good' | 'edge' }
  | { kind: 'dot'; why: 'miss' | 'early' | 'wideLeft' }
  | { kind: 'wide' }
  | { kind: 'out' };

export const OVERS = 2;
export const BALLS = OVERS * 6;
export const MAX_WICKETS = 2;
export const TARGET_RUNS = 22;

interface Spec {
  /** Seconds from release until the ball reaches the bat. */
  arrive: number;
  /** Timing window multiplier (bigger = easier). */
  window: number;
  weight: number;
}
export const DELIVERIES: Record<DeliveryKind, Spec> = {
  medium: { arrive: 1.1, window: 1, weight: 4 },
  fast: { arrive: 0.8, window: 0.8, weight: 2 },
  slow: { arrive: 1.5, window: 1.1, weight: 2 },
  yorker: { arrive: 0.95, window: 0.7, weight: 1 },
  bouncer: { arrive: 1.0, window: 0.75, weight: 1 },
  wide: { arrive: 1.1, window: 1, weight: 1 },
};
const KINDS = Object.keys(DELIVERIES) as DeliveryKind[];
const WAIT = 0.8;
const RESULT_TIME = 1.3;
/** Seconds past arrival after which an un-swung ball has gone by. */
const PASS = 0.15;

/** Timing error in seconds -> outcome tier; exported for tests. */
export function judgeSwing(error: number, kind: DeliveryKind): BallResult {
  const e = Math.abs(error) / DELIVERIES[kind].window;
  if (kind === 'wide') return { kind: 'dot', why: 'wideLeft' };
  if (e < 0.05) return { kind: 'runs', runs: 6, quality: 'six' };
  if (e < 0.11) return { kind: 'runs', runs: 4, quality: 'four' };
  if (e < 0.2) return { kind: 'runs', runs: 2, quality: 'good' };
  if (e < 0.3) return { kind: 'runs', runs: 1, quality: 'edge' };
  return { kind: 'dot', why: 'miss' };
}

/** Gully cricket batting: time one swing per delivery over two overs. */
export class CricketLogic {
  phase: CricketPhase = 'wait';
  runs = 0;
  wickets = 0;
  balls = 0; // legal deliveries faced
  kind: DeliveryKind = 'medium';
  /** Seconds since release. */
  t = 0;
  last: BallResult | null = null;
  swingAt: number | null = null;
  fours = 0;
  sixes = 0;
  private wait = 0;
  private resultTime = 0;
  private planned: DeliveryKind;

  constructor(private readonly rng: Rng) {
    this.planned = this.nextKind();
  }

  private nextKind(): DeliveryKind {
    const total = KINDS.reduce((a, k) => a + DELIVERIES[k].weight, 0);
    let r = this.rng() * total;
    for (const k of KINDS) {
      r -= DELIVERIES[k].weight;
      if (r <= 0) return k;
    }
    return pick(this.rng, KINDS);
  }

  get done(): boolean {
    return this.phase === 'over';
  }
  get arrive(): number {
    return DELIVERIES[this.kind].arrive;
  }
  get won(): boolean {
    return this.runs >= TARGET_RUNS;
  }
  get ballsLeft(): number {
    return BALLS - this.balls;
  }

  swing(): void {
    if (this.phase !== 'bowl' || this.swingAt !== null) return;
    this.swingAt = this.t;
    const err = this.t - this.arrive;
    if (err < -0.45) {
      // Swung far too early: a harmless air shot, the ball still comes.
      this.finishBall({ kind: 'dot', why: 'early' });
      return;
    }
    const res = judgeSwing(err, this.kind);
    if (res.kind === 'dot' && res.why === 'miss' && this.rng() < 0.5) {
      this.finishBall({ kind: 'out' });
    } else this.finishBall(res);
  }

  private finishBall(r: BallResult): void {
    this.last = r;
    if (r.kind === 'wide') {
      this.runs += 1;
    } else {
      this.balls++;
      if (r.kind === 'runs') {
        this.runs += r.runs;
        if (r.runs === 4) this.fours++;
        if (r.runs === 6) this.sixes++;
      } else if (r.kind === 'out') this.wickets++;
    }
    this.phase = 'result';
    this.resultTime = 0;
  }

  update(dt: number): void {
    if (this.phase === 'wait') {
      this.wait += dt;
      if (this.wait >= WAIT) {
        this.kind = this.planned;
        this.planned = this.nextKind();
        this.t = 0;
        this.swingAt = null;
        this.phase = 'bowl';
      }
    } else if (this.phase === 'bowl') {
      this.t += dt;
      if (this.t > this.arrive + PASS && this.swingAt === null) {
        // Let it go: a wide is a free run, anything else hits the stumps.
        this.finishBall(this.kind === 'wide' ? { kind: 'wide' } : { kind: 'out' });
      }
    } else if (this.phase === 'result') {
      this.resultTime += dt;
      if (this.resultTime >= RESULT_TIME) {
        if (this.balls >= BALLS || this.wickets >= MAX_WICKETS) this.phase = 'over';
        else {
          this.phase = 'wait';
          this.wait = 0;
        }
      }
    }
  }

  get score(): number {
    return this.runs;
  }

  summary(): { won: boolean; score: number; reward: number; message: Bilingual } {
    const frac = Math.min(1, this.runs / (TARGET_RUNS * 1.6));
    return {
      won: this.won,
      score: this.runs,
      reward: calcReward([30, 150], frac, this.won),
      message: this.won
        ? {
            bn: `${this.runs} রান! ${this.sixes} ছক্কা, ${this.fours} চার। দুর্দান্ত গলি ক্রিকেট!`,
            en: `${this.runs} runs! ${this.sixes} sixes, ${this.fours} fours. Brilliant gully cricket!`,
          }
        : {
            bn: `${this.runs} রান। লক্ষ্য ${TARGET_RUNS}, আরেকবার!`,
            en: `${this.runs} runs. The target was ${TARGET_RUNS}, try again!`,
          },
    };
  }
}
