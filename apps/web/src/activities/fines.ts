import type { Bi } from './common';
import { clamp } from './common';

/** Fines are small: never a wanted star, only rupees owed at the traffic booth. */
export const FINE_MIN = 100;
export const FINE_MAX = 500;
/** km/h over the limit that is tolerated before the camera flashes. */
export const SPEED_TOLERANCE = 8;
/** Seconds a camera stays quiet after it has fined you (so one pass is one fine). */
export const CAMERA_COOLDOWN = 25;
/** Slowest speed (km/h) at which crossing a red line still counts as running it. */
export const RED_MIN_KMH = 12;

export interface SpeedZone {
  id: string;
  name: Bi;
  /** Centre of the measured stretch (on the road). */
  x: number;
  z: number;
  /** Radius (m) of the stretch measured. */
  radius: number;
  limitKmh: number;
  /** Where the camera pole stands (on the pavement). */
  post: { x: number; z: number };
}

/** Avenue speed-camera zones (all on roads that exist in world/roadData.ts). */
export const SPEED_ZONES: readonly SpeedZone[] = [
  zone('strand-n', 'স্ট্র্যান্ড রোড উত্তর', 'Strand Road (north)', 58, -225, 40, 1, 0),
  zone('strand-s', 'স্ট্র্যান্ড রোড দক্ষিণ', 'Strand Road (south)', 58, 250, 40, 1, 0),
  zone('gt-n', 'জিটি রোড উত্তর', 'GT Road (north)', -58, -200, 40, -1, 0),
  zone('gt-s', 'জিটি রোড দক্ষিণ', 'GT Road (south)', -58, 200, 40, -1, 0),
  zone('ajc-s', 'এজেসি বোস রোড', 'AJC Bose Road', 330, 300, 50, 1, 0),
  zone('park-st', 'পার্ক স্ট্রিট', 'Park Street', 300, 190, 40, 0, 1),
];

function zone(
  id: string,
  bn: string,
  en: string,
  x: number,
  z: number,
  limitKmh: number,
  sx: number,
  sz: number,
): SpeedZone {
  // The pole stands beside the road on the pavement side given by (sx, sz).
  return {
    id,
    name: { bn, en },
    x,
    z,
    radius: 30,
    limitKmh,
    post: { x: x + sx * 9.6, z: z + sz * 9.6 },
  };
}

/** Crossings (indices into TrafficLights.crossings) that carry a red-light camera. */
export const RED_LIGHT_CROSSINGS: readonly number[] = [0, 2, 4, 7];

/** Vehicles that never get fined: sirens on duty (ambulance, police). */
export function isExempt(spec: { siren?: boolean; id?: string }): boolean {
  return !!spec.siren || spec.id === 'police' || spec.id === 'ambulance';
}

export function inZone(z: SpeedZone, x: number, zz: number): boolean {
  return Math.hypot(x - z.x, zz - z.z) <= z.radius;
}

/** Fine for speeding: 0 within limit + tolerance, else Rs100 plus Rs10 per km/h over, up to Rs500. */
export function speedFine(speedKmh: number, limitKmh: number): number {
  const over = speedKmh - limitKmh;
  if (!(over > SPEED_TOLERANCE)) return 0;
  return clamp(
    Math.round((FINE_MIN + (over - SPEED_TOLERANCE) * 10) / 10) * 10,
    FINE_MIN,
    FINE_MAX,
  );
}

/** Fine for running a red light: Rs300, a bit more when really fast. */
export function redLightFine(speedKmh: number): number {
  return clamp(300 + Math.max(0, Math.round((speedKmh - 40) / 10)) * 50, FINE_MIN + 200, FINE_MAX);
}

/** True when the vehicle moved across the stop line (sign of `along` flipped near the line). */
export function crossedLine(prevAlong: number, along: number, window = 8): boolean {
  if (Math.abs(prevAlong) > window || Math.abs(along) > window) return false;
  return (prevAlong < 0 && along >= 0) || (prevAlong > 0 && along <= 0);
}

export interface RedLightInput {
  prevAlong: number;
  along: number;
  /** Sideways offset from the crossing centre (m) and the road half-width. */
  lateral: number;
  half: number;
  speedKmh: number;
  /** The light is red now and was already red a moment ago (so yellow runs are not fined). */
  redNow: boolean;
  redBefore: boolean;
}

/** Whether this frame is a red-light violation. */
export function isRedLightViolation(i: RedLightInput): boolean {
  return (
    i.redNow &&
    i.redBefore &&
    i.speedKmh >= RED_MIN_KMH &&
    Math.abs(i.lateral) <= i.half + 1 &&
    crossedLine(i.prevAlong, i.along)
  );
}

export interface Fine {
  amount: number;
  kind: 'speed' | 'red';
  /** Where it happened (camera name). */
  where: Bi;
  speedKmh: number;
  limitKmh?: number;
}

/** The fines you still owe, saved with the browser. */
export class FineBook {
  due = 0;
  /** Fines ever issued / total ever paid (for the toast text and tests). */
  issued = 0;
  paidTotal = 0;
  constructor(private readonly onChange: (b: FineBook) => void = () => undefined) {}

  issue(amount: number): void {
    if (!(amount > 0)) return;
    this.due += Math.round(amount);
    this.issued++;
    this.onChange(this);
  }

  /** Pays as much as `money` allows; returns the rupees paid. */
  pay(money: number): number {
    const paid = clamp(Math.floor(money), 0, this.due);
    if (paid <= 0) return 0;
    this.due -= paid;
    this.paidTotal += paid;
    this.onChange(this);
    return paid;
  }

  toJSON(): { due: number; issued: number; paidTotal: number } {
    return { due: this.due, issued: this.issued, paidTotal: this.paidTotal };
  }

  static fromJSON(raw: unknown, onChange?: (b: FineBook) => void): FineBook {
    const b = new FineBook(onChange);
    if (raw && typeof raw === 'object') {
      const r = raw as Record<string, unknown>;
      const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
      b.due = Math.min(n(r['due']), 100000);
      b.issued = n(r['issued']);
      b.paidTotal = n(r['paidTotal']);
    }
    return b;
  }
}

/** Per-camera cooldown so a single pass gives one fine. */
export class CameraCooldowns {
  private readonly until = new Map<string, number>();
  ready(id: string, now: number): boolean {
    return (this.until.get(id) ?? -Infinity) <= now;
  }
  trigger(id: string, now: number, seconds = CAMERA_COOLDOWN): void {
    this.until.set(id, now + seconds);
  }
}

/**
 * Speed camera: a fine when the vehicle is inside the zone, above limit + tolerance and the camera
 * is ready. Exempt vehicles are never fined.
 */
export function checkSpeedZone(
  z: SpeedZone,
  p: { x: number; z: number },
  speedKmh: number,
  exempt: boolean,
  cooldowns: CameraCooldowns,
  now: number,
): Fine | null {
  if (exempt || !inZone(z, p.x, p.z) || !cooldowns.ready(z.id, now)) return null;
  const amount = speedFine(speedKmh, z.limitKmh);
  if (amount <= 0) return null;
  cooldowns.trigger(z.id, now);
  return { amount, kind: 'speed', where: z.name, speedKmh, limitKmh: z.limitKmh };
}
