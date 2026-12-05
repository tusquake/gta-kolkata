import type { Bi } from './common';
import { clamp } from './common';

export const BAY_LENGTH = 5.6;
export const BAY_WIDTH = 2.8;
/** Seconds you must sit still and straight in the bay. */
export const HOLD_SECONDS = 2;
/** Widest angle (rad) from the bay axis that still counts as parked (about 20 degrees). */
export const MAX_ANGLE = 0.35;
/** Slowest still: below this speed (m/s) the vehicle is "stopped". */
export const STILL_SPEED = 0.6;

export interface ParkingBay {
  id: string;
  site: Bi;
  x: number;
  z: number;
  /** Direction the long axis points: heading h means forward = (sin h, cos h). */
  heading: number;
}

/** A row of bays along a road. */
function row(
  site: string,
  bn: string,
  en: string,
  xs: number[],
  z: number,
  heading: number,
): ParkingBay[] {
  return xs.map((x, i) => ({ id: `${site}-${i + 1}`, site: { bn, en }, x, z, heading }));
}

const H = Math.PI / 2; // along +x
export const PARKING_BAYS: readonly ParkingBay[] = [
  // Park Street: kerb-side bays on the south edge of the avenue (z = 190, half-width 7).
  ...row('park-street', 'পার্ক স্ট্রিট', 'Park Street', [130, 137, 144, 151], 195.4, H),
  // Gariahat: the lane west of the crossing.
  ...row('gariahat', 'গড়িয়াহাট', 'Gariahat', [196, 203, 210], 281.6, H),
  // Stadium: the lane just south of the ground.
  ...row('stadium', 'স্টেডিয়াম', 'Stadium', [128, 135, 142, 149], -257.8, H),
];

export interface BayFit {
  /** Signed offset along the bay axis (m). */
  along: number;
  /** Signed offset across the bay (m). */
  lateral: number;
  /** Smallest angle (rad, 0..pi/2) between the vehicle and the bay axis; the nose may point either way. */
  angle: number;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Where a vehicle (centre x, z, heading) sits relative to a bay. */
export function bayFit(bay: ParkingBay, x: number, z: number, heading: number): BayFit {
  const ax = Math.sin(bay.heading);
  const az = Math.cos(bay.heading);
  const dx = x - bay.x;
  const dz = z - bay.z;
  const along = dx * ax + dz * az;
  const lateral = dx * az - dz * ax;
  const d = Math.abs(wrap(heading - bay.heading));
  return { along, lateral, angle: Math.min(d, Math.PI - d) };
}

/** True when the vehicle fits the bay: centre inside it, straight enough and short enough. */
export function isInside(fit: BayFit, vehicleLength: number): boolean {
  return (
    vehicleLength <= BAY_LENGTH + 1.2 &&
    Math.abs(fit.lateral) <= BAY_WIDTH / 2 &&
    Math.abs(fit.along) <= BAY_LENGTH / 2 &&
    fit.angle <= MAX_ANGLE
  );
}

export interface ParkingScore {
  /** 0..100. */
  accuracy: number;
  /** 0..100 each, for the breakdown. */
  angle: number;
  centring: number;
  grade: 'perfect' | 'great' | 'good' | 'ok';
}

/** Accuracy from straightness (50%), sideways centring (30%) and fore-aft centring (20%). */
export function parkingScore(fit: BayFit): ParkingScore {
  const angle = clamp(1 - fit.angle / MAX_ANGLE, 0, 1) * 100;
  const side = clamp(1 - Math.abs(fit.lateral) / (BAY_WIDTH / 2), 0, 1) * 100;
  const fore = clamp(1 - Math.abs(fit.along) / (BAY_LENGTH / 2), 0, 1) * 100;
  const accuracy = Math.round(angle * 0.5 + side * 0.3 + fore * 0.2);
  const grade =
    accuracy >= 92 ? 'perfect' : accuracy >= 78 ? 'great' : accuracy >= 55 ? 'good' : 'ok';
  return {
    accuracy,
    angle: Math.round(angle),
    centring: Math.round(side * 0.6 + fore * 0.4),
    grade,
  };
}

/** Small reward: Rs10-60 and 3-12 XP, better for neater parking. */
export function parkingReward(accuracy: number): { money: number; xp: number } {
  const a = clamp(accuracy, 0, 100);
  return { money: 10 + Math.round(a / 2), xp: 3 + Math.round(a / 11) };
}

/** Seconds before the same bay pays again. */
export const BAY_COOLDOWN = 90;

export interface ParkedResult {
  bay: ParkingBay;
  score: ParkingScore;
  reward: { money: number; xp: number };
}

/** Watches the player's vehicle: still and straight in a bay for HOLD_SECONDS earns a result once. */
export class ParkingTracker {
  private bayId: string | null = null;
  private held = 0;
  private readonly until = new Map<string, number>();
  /** 0..1 progress of the current hold (for a HUD ring). */
  progress = 0;

  constructor(private readonly bays: readonly ParkingBay[] = PARKING_BAYS) {}

  /** Call every frame while driving; pass null when on foot. */
  update(
    dt: number,
    now: number,
    v: { x: number; z: number; heading: number; speed: number; length: number } | null,
  ): ParkedResult | null {
    if (!v) return this.reset();
    let found: ParkingBay | null = null;
    let fit: BayFit | null = null;
    for (const bay of this.bays) {
      if (Math.abs(v.x - bay.x) > BAY_LENGTH || Math.abs(v.z - bay.z) > BAY_LENGTH) continue;
      const f = bayFit(bay, v.x, v.z, v.heading);
      if (isInside(f, v.length)) {
        found = bay;
        fit = f;
        break;
      }
    }
    if (
      !found ||
      !fit ||
      Math.abs(v.speed) > STILL_SPEED ||
      (this.until.get(found.id) ?? 0) > now
    ) {
      return this.reset();
    }
    if (this.bayId !== found.id) {
      this.bayId = found.id;
      this.held = 0;
    }
    this.held += dt;
    this.progress = clamp(this.held / HOLD_SECONDS, 0, 1);
    if (this.held < HOLD_SECONDS) return null;
    const score = parkingScore(fit);
    this.until.set(found.id, now + BAY_COOLDOWN);
    this.reset();
    return { bay: found, score, reward: parkingReward(score.accuracy) };
  }

  private reset(): null {
    this.bayId = null;
    this.held = 0;
    this.progress = 0;
    return null;
  }
}
