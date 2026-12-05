import { clamp, dist, type Bi, type Pt } from './common';

/** The delivery app is original: "Khabar Express" (খাবার এক্সপ্রেস). */
export const APP_NAME: Bi = { bn: 'খাবার এক্সপ্রেস', en: 'Khabar Express' };

export interface Restaurant extends Pt {
  id: string;
  name: Bi;
  dish: Bi;
}

export interface Order {
  restaurant: Restaurant;
  customer: Pt;
  /** Pickup to customer distance (m). */
  distance: number;
}

export type DeliveryState = 'off' | 'idle' | 'toPickup' | 'toDropoff';

export type DeliveryEvent =
  | { type: 'order'; order: Order }
  | { type: 'pickedUp'; order: Order; timeLimit: number }
  | { type: 'delivered'; pay: number; tip: number; heat: number; total: number }
  | { type: 'failed'; reason: 'late' | 'cancelled' };

export interface DeliveryDeps {
  rand: () => number;
  pickRestaurant: (from: Pt) => Restaurant | null;
  pickCustomer: (from: Pt) => Pt | null;
}

export const PICKUP_RADIUS = 5;
export const DROP_RADIUS = 6;
/** Seconds for a hot meal to go fully cold. */
export const COOL_SECONDS = 160;
export const MAX_TIP = 60;

export const payFor = (distance: number): number => Math.round(25 + distance * 0.25);

/** Delivery window: 5 m/s on foot plus a 35 s grace (bikes and bicycles beat it easily). */
export const timeLimitFor = (distance: number): number => Math.round(distance / 5 + 35);

/** Tip shrinks with how cold the food got (heat 100 = steaming, 0 = cold). */
export const tipForHeat = (heat: number): number => Math.round(MAX_TIP * clamp(heat / 100, 0, 1));

/** Food delivery gig: online -> an order arrives -> collect at the restaurant -> deliver hot. */
export class DeliveryGig {
  state: DeliveryState = 'off';
  order: Order | null = null;
  heat = 100;
  elapsed = 0;
  timeLimit = 0;
  deliveries = 0;
  earnings = 0;
  private wait = 0;

  constructor(private readonly deps: DeliveryDeps) {}

  get online(): boolean {
    return this.state !== 'off';
  }

  setOnline(on: boolean): void {
    if (on === this.online) return;
    this.state = on ? 'idle' : 'off';
    this.order = null;
    this.wait = 2 + this.deps.rand() * 3;
  }

  /** Cancel the current order (no pay). */
  cancel(): DeliveryEvent[] {
    if (this.state !== 'toPickup' && this.state !== 'toDropoff') return [];
    this.order = null;
    this.state = 'idle';
    this.wait = 5;
    return [{ type: 'failed', reason: 'cancelled' }];
  }

  target(): Pt | null {
    if (this.state === 'toPickup') return this.order?.restaurant ?? null;
    if (this.state === 'toDropoff') return this.order?.customer ?? null;
    return null;
  }

  get timeLeft(): number {
    return Math.max(0, this.timeLimit - this.elapsed);
  }

  update(dt: number, at: Pt): DeliveryEvent[] {
    const out: DeliveryEvent[] = [];
    if (this.state === 'idle') {
      this.wait -= dt;
      if (this.wait > 0) return out;
      const restaurant = this.deps.pickRestaurant(at);
      const customer = restaurant ? this.deps.pickCustomer(restaurant) : null;
      if (!restaurant || !customer) {
        this.wait = 4;
        return out;
      }
      this.order = { restaurant, customer, distance: dist(restaurant, customer) };
      this.state = 'toPickup';
      out.push({ type: 'order', order: this.order });
    } else if (this.state === 'toPickup') {
      if (dist(at, this.order!.restaurant) <= PICKUP_RADIUS) {
        this.state = 'toDropoff';
        this.heat = 100;
        this.elapsed = 0;
        this.timeLimit = timeLimitFor(this.order!.distance);
        out.push({ type: 'pickedUp', order: this.order!, timeLimit: this.timeLimit });
      }
    } else if (this.state === 'toDropoff') {
      const o = this.order!;
      this.elapsed += dt;
      this.heat = Math.max(0, this.heat - (100 / COOL_SECONDS) * dt);
      if (dist(at, o.customer) <= DROP_RADIUS) {
        const pay = payFor(o.distance);
        const tip = tipForHeat(this.heat);
        const total = pay + tip;
        this.deliveries++;
        this.earnings += total;
        this.state = 'idle';
        this.order = null;
        this.wait = 3 + this.deps.rand() * 3;
        out.push({ type: 'delivered', pay, tip, heat: Math.round(this.heat), total });
      } else if (this.elapsed > this.timeLimit) {
        this.state = 'idle';
        this.order = null;
        this.wait = 5;
        out.push({ type: 'failed', reason: 'late' });
      }
    }
    return out;
  }
}

/** Original eateries (no real brands). Positions are pavement spots beside the main roads. */
export const RESTAURANTS: readonly Restaurant[] = [
  r(
    'rt-luchi',
    67,
    -240,
    'পিসির লুচি ঘর',
    "Pishi's Luchi Ghor",
    'লুচি-আলুর দম',
    'Luchi and aloor dom',
  ),
  r(
    'rt-biryani',
    67,
    -80,
    'দাদার বিরিয়ানি কর্নার',
    "Dada's Biryani Corner",
    'কলকাতা বিরিয়ানি',
    'Kolkata biryani',
  ),
  r('rt-fuchka', 67, 60, 'ফুচকা গলি', 'Fuchka Gali', 'ফুচকা', 'Fuchka'),
  r('rt-roll', 67, 260, 'রোল-ওয়ালা কাকু', "Roll-wala Kaku's", 'কাটি রোল', 'Kathi roll'),
  r('rt-mishti', 49, -150, 'মিষ্টি ঘর', 'Mishti Ghar', 'রসগোল্লা', 'Rosogolla'),
  r('rt-jhalmuri', 49, 160, 'ঝালমুড়ি জংশন', 'Jhalmuri Junction', 'ঝালমুড়ি', 'Jhalmuri'),
];

function r(
  id: string,
  x: number,
  z: number,
  bn: string,
  en: string,
  dbn: string,
  den: string,
): Restaurant {
  return { id, x, z, name: { bn, en }, dish: { bn: dbn, en: den } };
}
