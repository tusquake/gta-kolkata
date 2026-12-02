import { calcReward, clamp, triangle } from './common';
import type { Bilingual, Rng } from './types';

export type PenaltyPhase = 'aim' | 'power' | 'flight' | 'outcome' | 'over';
export type ShotOutcome = 'goal' | 'saved' | 'wide' | 'over';

export const PENALTY_SHOTS = 5;
export const GOALS_TO_WIN = 3;
const AIM_PERIOD = 1.7;
const POWER_PERIOD = 1.4;
const FLIGHT_TIME = 0.6;
const OUTCOME_TIME = 1.2;
const KEEPER_ZONES = [-0.7, 0, 0.7] as const;
/** Chance the keeper reads the correct side from the run-up. */
const KEEPER_READ = 0.3;

/** Pure penalty shoot-out: lock an aim marker, then a power marker; the keeper dives. */
export class PenaltyLogic {
  phase: PenaltyPhase = 'aim';
  shot = 0;
  goals = 0;
  history: ShotOutcome[] = [];
  /** -1.2..1.2; |x|<=1 is inside the posts. */
  aimX = 0;
  power = 0;
  keeperX = 0;
  keeperTarget = 0;
  lastOutcome: ShotOutcome | null = null;
  private t = 0;
  private phaseTime = 0;

  constructor(private readonly rng: Rng) {}

  get done(): boolean {
    return this.phase === 'over';
  }
  get won(): boolean {
    return this.goals >= GOALS_TO_WIN;
  }
  /** 0..1 progress through flight (for animation). */
  get flightT(): number {
    return clamp(this.phaseTime / FLIGHT_TIME, 0, 1);
  }

  /** Marker value for the current phase. */
  get marker(): number {
    return this.phase === 'aim'
      ? triangle(this.t, AIM_PERIOD) * 2.4 - 1.2
      : this.phase === 'power'
        ? triangle(this.t, POWER_PERIOD)
        : this.power;
  }

  /** Space / tap: locks the aim, then the power which fires the shot. */
  press(): void {
    if (this.phase === 'aim') {
      this.aimX = triangle(this.t, AIM_PERIOD) * 2.4 - 1.2;
      this.phase = 'power';
      this.t = 0;
    } else if (this.phase === 'power') {
      this.power = triangle(this.t, POWER_PERIOD);
      this.fire();
    }
  }

  private fire(): void {
    // The keeper picks a zone at the kick: sometimes reads the right side, otherwise guesses.
    if (this.rng() < KEEPER_READ) {
      this.keeperTarget = KEEPER_ZONES.reduce((best, z) =>
        Math.abs(z - this.aimX) < Math.abs(best - this.aimX) ? z : best,
      );
    } else {
      this.keeperTarget = KEEPER_ZONES[Math.min(2, Math.floor(this.rng() * 3))]!;
    }
    this.phase = 'flight';
    this.phaseTime = 0;
  }

  /** Outcome rule, exposed for tests. */
  static judge(aimX: number, power: number, keeperX: number): ShotOutcome {
    if (Math.abs(aimX) > 1) return 'wide';
    if (power > 0.93) return 'over';
    const reach = 0.42 + (1 - power) * 0.35; // soft shots are easier to reach
    return Math.abs(aimX - keeperX) < reach ? 'saved' : 'goal';
  }

  update(dt: number): void {
    this.t += dt;
    if (this.phase === 'flight') {
      this.phaseTime += dt;
      this.keeperX += (this.keeperTarget - this.keeperX) * Math.min(1, dt * 7);
      if (this.phaseTime >= FLIGHT_TIME) {
        const o = PenaltyLogic.judge(this.aimX, this.power, this.keeperTarget);
        this.lastOutcome = o;
        this.history.push(o);
        if (o === 'goal') this.goals++;
        this.shot++;
        this.phase = 'outcome';
        this.phaseTime = 0;
      }
    } else if (this.phase === 'outcome') {
      this.phaseTime += dt;
      this.keeperX += (0 - this.keeperX) * Math.min(1, dt * 3);
      if (this.phaseTime >= OUTCOME_TIME) {
        const remaining = PENALTY_SHOTS - this.shot;
        // Stop early once the result is decided.
        const decided =
          this.goals >= GOALS_TO_WIN || this.goals + remaining < GOALS_TO_WIN || remaining === 0;
        this.phase = decided ? 'over' : 'aim';
        this.t = 0;
        this.keeperTarget = 0;
      }
    }
  }

  get score(): number {
    return this.goals;
  }

  summary(): { won: boolean; score: number; reward: number; message: Bilingual } {
    const reward = calcReward([40, 120], this.goals / PENALTY_SHOTS, this.won);
    return {
      won: this.won,
      score: this.goals,
      reward,
      message: this.won
        ? {
            bn: `${this.goals} গোল! ময়দান মাতিয়ে দিলে!`,
            en: `${this.goals} goals! The maidan is cheering!`,
          }
        : { bn: `${this.goals} গোল, পরের বার হবে!`, en: `${this.goals} goals, next time!` },
    };
  }
}
