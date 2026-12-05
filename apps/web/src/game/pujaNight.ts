/**
 * Pandal Parikrama Night: a 4-minute time-limited Puja event. Walk (or drive) between the
 * neighbourhood pandals in a loop; every new pandal scores points, quick consecutive visits build a
 * streak multiplier and finishing a loop of pandals adds a bonus. Pure state machine: the game
 * feeds in positions and the clock, and draws fireworks / the chip.
 */

export const PUJA_NIGHT_SECONDS = 240;
/** Metres from a pandal's centre that count as "visiting" it (works from a vehicle too). */
export const VISIT_RADIUS = 9;
export const BASE_POINTS = 100;
/** Distinct pandals that make one full loop. */
export const LOOP_SIZE = 5;
export const LOOP_BONUS = 1000;
/** A visit within this many seconds of the previous one extends the streak. */
export const STREAK_WINDOW = 50;
export const MAX_MULTIPLIER = 3;
export const MAX_REWARD = 20_000;
/** How close to the main Puja district you must stand to start it. */
export const START_RADIUS = 35;

export interface PujaSite {
  id: string;
  x: number;
  z: number;
}

export type PujaPhase = 'idle' | 'running' | 'finished';

export interface VisitResult {
  site: PujaSite;
  points: number;
  multiplier: number;
  loopCompleted: boolean;
}

export interface PujaResult {
  score: number;
  visits: number;
  loops: number;
  rupees: number;
}

/** Night means after 18:30 and before 04:30. */
export function isNightHour(hour: number): boolean {
  const h = ((hour % 24) + 24) % 24;
  return h >= 18.5 || h < 4.5;
}

/** True when the player may start the event by pressing E here. */
export function canStartPujaNight(
  hour: number,
  at: { x: number; z: number },
  anchor: { x: number; z: number },
  radius = START_RADIUS,
): boolean {
  return isNightHour(hour) && Math.hypot(at.x - anchor.x, at.z - anchor.z) <= radius;
}

export const rupeesFor = (score: number): number =>
  Math.min(MAX_REWARD, Math.max(0, Math.round(score)));

/** Streak multiplier for the nth consecutive quick visit (1-based): 1, 1.5, 2, 2.5, 3 (max). */
export const multiplierFor = (streak: number): number =>
  Math.min(MAX_MULTIPLIER, 1 + 0.5 * Math.max(0, streak - 1));

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export class PujaNight {
  phase: PujaPhase = 'idle';
  timeLeft = 0;
  score = 0;
  visits = 0;
  loops = 0;
  private streak = 0;
  private sinceVisit = Infinity;
  private last: string | null = null;
  private readonly seen = new Set<string>();

  constructor(
    private readonly sites: readonly PujaSite[],
    private readonly seconds = PUJA_NIGHT_SECONDS,
    private readonly loopSize = Math.min(LOOP_SIZE, sites.length),
  ) {}

  get running(): boolean {
    return this.phase === 'running';
  }

  /** Pandals visited in the current loop, and how many make a loop. */
  get loopProgress(): { done: number; total: number } {
    return { done: this.seen.size, total: this.loopSize };
  }

  get currentMultiplier(): number {
    return this.sinceVisit <= STREAK_WINDOW ? multiplierFor(this.streak + 1) : 1;
  }

  start(): boolean {
    if (this.phase === 'running' || this.sites.length === 0) return false;
    this.phase = 'running';
    this.timeLeft = this.seconds;
    this.score = this.visits = this.loops = this.streak = 0;
    this.sinceVisit = Infinity;
    this.last = null;
    this.seen.clear();
    return true;
  }

  /** Advances the clock; returns true on the frame the time runs out. */
  update(dt: number): boolean {
    if (this.phase !== 'running') return false;
    this.sinceVisit += dt;
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      return true;
    }
    return false;
  }

  /** Nearest pandal still to visit in this loop (for the arrow/distance hint). */
  nearestTarget(x: number, z: number): { site: PujaSite; distance: number } | null {
    let best: { site: PujaSite; distance: number } | null = null;
    for (const s of this.sites) {
      if (this.seen.has(s.id) || s.id === this.last) continue;
      const d = Math.hypot(s.x - x, s.z - z);
      if (!best || d < best.distance) best = { site: s, distance: d };
    }
    return best;
  }

  /** Call every frame with the player's position; scores the pandal being entered, if any. */
  visitAt(x: number, z: number): VisitResult | null {
    if (this.phase !== 'running') return null;
    for (const s of this.sites) {
      if (this.seen.has(s.id) || s.id === this.last) continue;
      if (Math.hypot(s.x - x, s.z - z) > VISIT_RADIUS) continue;
      this.streak = this.sinceVisit <= STREAK_WINDOW ? this.streak + 1 : 1;
      this.sinceVisit = 0;
      const multiplier = multiplierFor(this.streak);
      let points = Math.round(BASE_POINTS * multiplier);
      this.seen.add(s.id);
      this.visits++;
      this.last = s.id;
      let loopCompleted = false;
      if (this.seen.size >= this.loopSize) {
        loopCompleted = true;
        this.loops++;
        points += LOOP_BONUS;
        this.seen.clear(); // a new loop: every pandal (but the one you stand in) counts again
      }
      this.score += points;
      return { site: s, points, multiplier, loopCompleted };
    }
    return null;
  }

  /** Ends the event (time up or abandoned) and returns the result. */
  finish(): PujaResult {
    this.phase = 'finished';
    return {
      score: this.score,
      visits: this.visits,
      loops: this.loops,
      rupees: rupeesFor(this.score),
    };
  }

  /** Back to idle so it can be started again. */
  reset(): void {
    this.phase = 'idle';
    this.timeLeft = 0;
  }
}
