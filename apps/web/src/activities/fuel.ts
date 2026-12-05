import type { VehicleSpec } from '../vehicles/vehicleSpecs';
import { clamp, type Bi, type Pt } from './common';

/** Master switch: set to false to turn fuel (and the empty-tank stall) off everywhere. */
export const FUEL_ENABLED = true;

/** Rupees per litre and tank sizes: deliberately cheap (a full tank costs about a hundred). */
export const PRICE_PER_LITRE = 3;
export const REFUEL_LITRES_PER_SEC = 12;
export const DEFAULT_CAPACITY = 30;

const CAPACITY: Record<string, number> = {
  bike: 12,
  scooter: 10,
  toto: 18,
  auto: 20,
  taxi: 35,
  ambassador: 40,
  minibus: 50,
  ambulance: 45,
  truck: 70,
  bus: 80,
};

/** Powered road vehicles use fuel; pedal, hand-pulled, horse-drawn and boats do not here. */
export function isPowered(spec: VehicleSpec): boolean {
  return spec.category === 'road' && spec.engine.gain > 0 && spec.id !== 'victoria';
}

export const capacityOf = (specId: string): number => CAPACITY[specId] ?? DEFAULT_CAPACITY;

/** One vehicle's tank. */
export class FuelTank {
  level: number;
  constructor(
    readonly capacity: number = DEFAULT_CAPACITY,
    startFraction = 0.85,
  ) {
    this.level = capacity * clamp(startFraction, 0, 1);
  }

  get fraction(): number {
    return this.capacity > 0 ? this.level / this.capacity : 0;
  }

  get empty(): boolean {
    return this.level <= 0.0001;
  }

  /** Litres per second used at a speed (km/h): idle plus a share that grows with speed. */
  static burnRate(speedKmh: number, throttle: number): number {
    const idle = 0.0018;
    const run = 0.00042 * Math.max(0, speedKmh) * (throttle > 0.05 ? 1 : 0.25);
    return idle + run;
  }

  burn(dt: number, speedKmh: number, throttle: number): void {
    if (dt <= 0) return;
    this.level = Math.max(0, this.level - FuelTank.burnRate(speedKmh, throttle) * dt);
  }

  /** Adds up to `litres`; returns what actually went in. */
  fill(litres: number): number {
    const add = clamp(litres, 0, this.capacity - this.level);
    this.level += add;
    return add;
  }

  /** What topping up the whole tank would cost, in rupees. */
  fullCost(): number {
    return fuelCost(this.capacity - this.level);
  }
}

export const fuelCost = (litres: number): number =>
  Math.ceil(Math.max(0, litres) * PRICE_PER_LITRE);

/** How many litres the player can pay for (up to the empty space in the tank). */
export function affordableLitres(tank: FuelTank, money: number): number {
  return Math.min(tank.capacity - tank.level, Math.floor(Math.max(0, money) / PRICE_PER_LITRE));
}

/** Body damage as a counter (0 = new, 100 = wrecked) that a future visual can read. */
export class Damage {
  value = 0;

  /** A crash: `speedLoss` is the sudden drop in m/s. */
  hit(speedLoss: number): void {
    this.value = clamp(this.value + Math.max(0, speedLoss) * 2.2, 0, 100);
  }

  get fraction(): number {
    return this.value / 100;
  }

  /** Rupees to fix everything (cheap at level 1). */
  repairCost(): number {
    return this.value < 0.5 ? 0 : Math.max(10, Math.ceil(this.value * 1.2));
  }

  repair(): void {
    this.value = 0;
  }
}

export interface RoadsideSite extends Pt {
  id: string;
  name: Bi;
}

const site = (id: string, x: number, z: number, bn: string, en: string): RoadsideSite => ({
  id,
  x,
  z,
  name: { bn, en },
});

/** Fuel stations on the road network (positions on road centre lines; see world/roadData.ts). */
export const FUEL_STATIONS: readonly RoadsideSite[] = [
  site('fs-strand-north', 58, -300, 'স্ট্র্যান্ড পেট্রোল পাম্প', 'Strand Road Pump'),
  site('fs-strand-mid', 58, -120, 'বন্দর পেট্রোল পাম্প', 'Port Pump'),
  site('fs-strand-south', 58, 230, 'দক্ষিণ পেট্রোল পাম্প', 'Southern Pump'),
  site('fs-maidan', 200, 90, 'ময়দান পেট্রোল পাম্প', 'Maidan Pump'),
  site('fs-park', 300, 190, 'পার্ক স্ট্রিট পাম্প', 'Park Street Pump'),
  site('fs-stadium', 200, -260, 'স্টেডিয়াম পাম্প', 'Stadium Pump'),
  site('fs-bose', 330, 330, 'বোস রোড পাম্প', 'Bose Road Pump'),
  site('fs-lane-east', 365, -150, 'পূর্ব পেট্রোল পাম্প', 'Eastern Pump'),
  site('fs-south-lane', 150, 380, 'দক্ষিণ লেন পাম্প', 'South Lane Pump'),
];

/** Repair shops (garages) on the road network. */
export const REPAIR_SHOPS: readonly RoadsideSite[] = [
  site('rs-strand', 58, -200, 'স্ট্র্যান্ড গ্যারেজ', 'Strand Garage'),
  site('rs-south', 58, 330, 'দক্ষিণ গ্যারেজ', 'Southern Garage'),
  site('rs-lane', 250, 280, 'মেরামতি দোকান', 'Repair Dokan'),
  site('rs-college', 235, -120, 'কলেজ রোড গ্যারেজ', 'College Road Garage'),
];

/** The site whose ring (radius `r`) contains the point, or null. */
export function siteAt(
  list: readonly RoadsideSite[],
  x: number,
  z: number,
  r = 9,
): RoadsideSite | null {
  let best: RoadsideSite | null = null;
  let bd = r;
  for (const s of list) {
    const d = Math.hypot(s.x - x, s.z - z);
    if (d <= bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}
