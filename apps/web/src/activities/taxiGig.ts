import { clamp, dist, type Bi, type Pt } from './common';

export interface TaxiDestination extends Pt {
  id: string;
  name: Bi;
}

export interface Passenger {
  pickup: Pt;
  dest: TaxiDestination;
  /** Straight-line distance of the trip (m). */
  distance: number;
}

export type TaxiState = 'off' | 'waiting' | 'hailing' | 'ride';

export type TaxiEvent =
  | { type: 'hail'; passenger: Passenger }
  | { type: 'pickup'; passenger: Passenger; timeLimit: number }
  | {
      type: 'delivered';
      fare: number;
      tip: number;
      streakBonus: number;
      total: number;
      streak: number;
    }
  | { type: 'failed'; reason: 'late' | 'left-cab' | 'expired' };

export interface TaxiContext extends Pt {
  speedKmh: number;
  /** Driving a taxi (the yellow cab or the Ambassador). */
  inTaxi: boolean;
}

export interface TaxiDeps {
  rand: () => number;
  /** A pavement spot to hail from, near the cab. */
  pickSpot: (from: Pt) => Pt | null;
  /** Where the passenger wants to go (150-500 m away, a named landmark). */
  pickDestination: (from: Pt) => TaxiDestination | null;
}

export const FARE_BASE = 30;
export const FARE_PER_METRE = 0.3;
export const PICKUP_RADIUS = 7;
export const DROP_RADIUS = 14;
export const HAIL_EXPIRES = 100;
export const MAX_STREAK = 5;

/** Time allowed for a trip: a brisk 7 m/s average plus 30 s of grace. */
export const timeLimitFor = (distance: number): number => Math.round(distance / 7 + 30);

export const baseFare = (distance: number): number =>
  Math.round(FARE_BASE + distance * FARE_PER_METRE);

/** Tip for speed (0-40) and clean driving (0-25), before the streak multiplier. */
export function tipFor(timeLeft: number, limit: number, mishaps: number): number {
  const speed = 40 * clamp(timeLeft / Math.max(1, limit), 0, 1);
  const safety = Math.max(0, 25 - 12 * mishaps);
  return Math.round(speed + safety);
}

/** Taxi fare gig: on duty -> a passenger hails -> pick up -> drop at the landmark in time. */
export class TaxiGig {
  state: TaxiState = 'off';
  passenger: Passenger | null = null;
  streak = 0;
  trips = 0;
  earnings = 0;
  crashes = 0;
  redLights = 0;
  /** Seconds since pickup (during a ride) and the limit for this trip. */
  elapsed = 0;
  timeLimit = 0;
  private wait = 0;
  private hailAge = 0;
  private outOfCab = 0;

  constructor(private readonly deps: TaxiDeps) {}

  get onDuty(): boolean {
    return this.state !== 'off';
  }

  setDuty(on: boolean): void {
    if (on === this.onDuty) return;
    this.state = on ? 'waiting' : 'off';
    this.passenger = null;
    this.wait = 3 + this.deps.rand() * 4;
    this.streak = on ? this.streak : 0;
  }

  /** Where the marker should be: the pickup spot while hailing, the drop-off during a ride. */
  target(): Pt | null {
    if (this.state === 'hailing') return this.passenger?.pickup ?? null;
    if (this.state === 'ride') return this.passenger?.dest ?? null;
    return null;
  }

  noteCrash(): void {
    if (this.state === 'ride') this.crashes++;
  }

  noteRedLight(): void {
    if (this.state === 'ride') this.redLights++;
  }

  /** Seconds left on the ride clock. */
  get timeLeft(): number {
    return Math.max(0, this.timeLimit - this.elapsed);
  }

  update(dt: number, ctx: TaxiContext): TaxiEvent[] {
    const out: TaxiEvent[] = [];
    switch (this.state) {
      case 'off':
        break;
      case 'waiting': {
        if (!ctx.inTaxi) break;
        this.wait -= dt;
        if (this.wait > 0) break;
        const pickup = this.deps.pickSpot(ctx);
        const dest = pickup ? this.deps.pickDestination(pickup) : null;
        if (!pickup || !dest) {
          this.wait = 4;
          break;
        }
        this.passenger = { pickup, dest, distance: dist(pickup, dest) };
        this.state = 'hailing';
        this.hailAge = 0;
        out.push({ type: 'hail', passenger: this.passenger });
        break;
      }
      case 'hailing': {
        const p = this.passenger!;
        this.hailAge += dt;
        if (ctx.inTaxi && dist(ctx, p.pickup) <= PICKUP_RADIUS && ctx.speedKmh < 10) {
          this.state = 'ride';
          this.elapsed = 0;
          this.timeLimit = timeLimitFor(p.distance);
          this.crashes = 0;
          this.redLights = 0;
          this.outOfCab = 0;
          out.push({ type: 'pickup', passenger: p, timeLimit: this.timeLimit });
        } else if (this.hailAge > HAIL_EXPIRES) {
          this.state = 'waiting';
          this.passenger = null;
          this.wait = 4;
          out.push({ type: 'failed', reason: 'expired' });
        }
        break;
      }
      case 'ride': {
        const p = this.passenger!;
        this.elapsed += dt;
        this.outOfCab = ctx.inTaxi ? 0 : this.outOfCab + dt;
        if (this.outOfCab > 10) return this.fail('left-cab', out);
        if (this.elapsed > this.timeLimit) return this.fail('late', out);
        if (ctx.inTaxi && dist(ctx, p.dest) <= DROP_RADIUS && ctx.speedKmh < 12) {
          const mishaps = this.crashes + this.redLights;
          const fare = baseFare(p.distance);
          const tip = tipFor(this.timeLimit - this.elapsed, this.timeLimit, mishaps);
          const clean = mishaps === 0;
          const bonusRate = 0.1 * Math.min(this.streak, MAX_STREAK);
          const streakBonus = Math.round((fare + tip) * bonusRate);
          const total = fare + tip + streakBonus;
          this.streak = clean ? this.streak + 1 : 0;
          this.trips++;
          this.earnings += total;
          this.state = 'waiting';
          this.passenger = null;
          this.wait = 4 + this.deps.rand() * 4;
          out.push({ type: 'delivered', fare, tip, streakBonus, total, streak: this.streak });
        }
        break;
      }
    }
    return out;
  }

  private fail(reason: 'late' | 'left-cab', out: TaxiEvent[]): TaxiEvent[] {
    this.streak = 0;
    this.state = 'waiting';
    this.passenger = null;
    this.wait = 6;
    out.push({ type: 'failed', reason });
    return out;
  }
}
