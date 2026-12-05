/**
 * TR05: breakdown and towing (pure logic): eligibility, fare by distance, the tow truck's
 * arrival time and the job that drives it from "called" to "delivered".
 */
export interface Pt {
  x: number;
  z: number;
}

export const TOW_BASE = 60;
export const TOW_PER_METRE = 0.2;
export const TOW_MAX = 400;
export const TRUCK_SPEED = 14;
export const TOW_SPEED = 9;
export const ARRIVE_MIN_S = 6;
export const ARRIVE_MAX_S = 30;
export const HOOK_SECONDS = 2.5;
export const SERVICE_SECONDS = 2;
/** The truck starts this far from the broken vehicle. */
export const TRUCK_START = 110;
/** Share of the tank refilled and body damage repaired at the garage ("a bit"). */
export const TOW_REFUEL = 0.5;
export const TOW_REPAIR = 40;
/** Damage (0..100) at which a vehicle counts as wrecked. */
export const WRECKED = 55;
/** Gap (m) between the truck and the vehicle it drags. */
const HOOK_GAP = 6.5;

export const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.z - b.z);

/** Rupees for a tow covering `metres` (to the nearest garage or pump). */
export function towFare(metres: number): number {
  return Math.min(TOW_MAX, Math.round(TOW_BASE + Math.max(0, metres) * TOW_PER_METRE));
}

export function nearestSite<T extends Pt>(from: Pt, sites: readonly T[]): T | null {
  let best: T | null = null;
  let bd = Infinity;
  for (const s of sites) {
    const d = dist(from, s);
    if (d < bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}

export interface TowCheck {
  hasVehicle: boolean;
  /** Powered vehicle with an empty tank. */
  tankEmpty: boolean;
  damage: number;
  money: number;
  fare: number;
  jobActive: boolean;
}

export interface TowOffer {
  enabled: boolean;
  /** Short reason shown next to a disabled button. */
  reason: string;
}

/** Never traps the player: no vehicle, no breakdown or no money just disables the button. */
export function towOffer(c: TowCheck): TowOffer {
  if (c.jobActive) return { enabled: false, reason: 'A tow truck is already on its way' };
  if (!c.hasVehicle) return { enabled: false, reason: 'No vehicle to tow' };
  if (!c.tankEmpty && c.damage < WRECKED)
    return { enabled: false, reason: 'Your vehicle still runs: no tow needed' };
  if (c.money < c.fare) return { enabled: false, reason: 'Not enough money for the tow' };
  return { enabled: true, reason: '' };
}

/** Seconds the truck takes to reach a vehicle `metres` away (never instant, never endless). */
export function arrivalSeconds(metres: number): number {
  return Math.min(ARRIVE_MAX_S, Math.max(ARRIVE_MIN_S, metres / TRUCK_SPEED));
}

export type TowPhase = 'arriving' | 'hooking' | 'dragging' | 'servicing' | 'leaving' | 'done';

/**
 * One tow: the truck drives in a straight line to the vehicle, hooks it, drags it to `site`,
 * services it and drives away. `truck` and `car` are the positions to draw each frame.
 */
export class TowJob {
  phase: TowPhase = 'arriving';
  readonly truck: Pt;
  car: Pt;
  /** Heading (radians, forward = (sin h, cos h)) of the truck. */
  heading: number;
  private t = 0;
  private readonly meet: Pt;
  private dragTarget: Pt;

  constructor(
    car: Pt,
    readonly site: Pt,
    /** Direction (radians) the truck comes from. */
    approach = 0,
  ) {
    this.car = { ...car };
    const ux = Math.sin(approach);
    const uz = Math.cos(approach);
    this.truck = { x: car.x + ux * TRUCK_START, z: car.z + uz * TRUCK_START };
    this.meet = { x: car.x + ux * HOOK_GAP, z: car.z + uz * HOOK_GAP };
    this.heading = approach + Math.PI;
    this.dragTarget = { ...site };
  }

  get fare(): number {
    return towFare(dist(this.car, this.site));
  }

  /** Moves the truck towards `target`; true once it is there. */
  private moveTo(target: Pt, speed: number, dt: number): boolean {
    const d = dist(this.truck, target);
    if (d < 0.05) return true;
    const step = Math.min(d, speed * dt);
    this.heading = Math.atan2(target.x - this.truck.x, target.z - this.truck.z);
    this.truck.x += ((target.x - this.truck.x) / d) * step;
    this.truck.z += ((target.z - this.truck.z) / d) * step;
    return step >= d - 1e-6;
  }

  /** Advance by dt; returns true on the frame the garage service finishes. */
  step(dt: number): boolean {
    this.t += dt;
    switch (this.phase) {
      case 'arriving':
        if (this.moveTo(this.meet, TRUCK_SPEED, dt)) this.go('hooking');
        return false;
      case 'hooking':
        if (this.t >= HOOK_SECONDS) {
          // Drive on to a point just beyond the site so the dragged vehicle ends up on it.
          const d = dist(this.meet, this.site) || 1;
          this.dragTarget = {
            x: this.site.x + ((this.site.x - this.meet.x) / d) * HOOK_GAP,
            z: this.site.z + ((this.site.z - this.meet.z) / d) * HOOK_GAP,
          };
          this.go('dragging');
        }
        return false;
      case 'dragging': {
        const arrived = this.moveTo(this.dragTarget, TOW_SPEED, dt);
        this.car = {
          x: this.truck.x - Math.sin(this.heading) * HOOK_GAP,
          z: this.truck.z - Math.cos(this.heading) * HOOK_GAP,
        };
        if (arrived) this.go('servicing');
        return false;
      }
      case 'servicing':
        if (this.t >= SERVICE_SECONDS) {
          this.go('leaving');
          return true;
        }
        return false;
      case 'leaving':
        this.moveTo(
          {
            x: this.truck.x + Math.sin(this.heading) * 100,
            z: this.truck.z + Math.cos(this.heading) * 100,
          },
          TRUCK_SPEED,
          dt,
        );
        if (this.t > 6) this.phase = 'done';
        return false;
      default:
        return false;
    }
  }

  private go(p: TowPhase): void {
    this.phase = p;
    this.t = 0;
  }

  get active(): boolean {
    return this.phase !== 'done';
  }
}
