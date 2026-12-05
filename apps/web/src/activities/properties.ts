import { isNum, type Bi, type Pt } from './common';

export type PropertyKind = 'flat' | 'stall';

export interface PropertyDef extends Pt {
  id: string;
  kind: PropertyKind;
  name: Bi;
  hood: Bi;
  price: number;
  /** Rupees earned per game day (12 real minutes). */
  incomePerDay: number;
}

const p = (
  id: string,
  kind: PropertyKind,
  x: number,
  z: number,
  name: [string, string],
  hood: [string, string],
  price: number,
  rate: number,
): PropertyDef => ({
  id,
  kind,
  x,
  z,
  name: { bn: name[0], en: name[1] },
  hood: { bn: hood[0], en: hood[1] },
  price,
  incomePerDay: Math.round(price * rate),
});

/** Three flats and two tea stalls. Prices are rupees; flats pay ~1.5% a day, stalls ~3%. */
export const PROPERTIES: readonly PropertyDef[] = [
  p(
    'flat-shyambazar',
    'flat',
    67,
    -312,
    ['শ্যামবাজারের ফ্ল্যাট', 'Shyambazar flat'],
    ['শ্যামবাজার', 'Shyambazar'],
    12000,
    0.015,
  ),
  p(
    'flat-kalighat',
    'flat',
    67,
    312,
    ['কালীঘাটের ফ্ল্যাট', 'Kalighat flat'],
    ['কালীঘাট', 'Kalighat'],
    28000,
    0.015,
  ),
  p(
    'flat-park-street',
    'flat',
    67,
    150,
    ['পার্ক স্ট্রিটের ফ্ল্যাট', 'Park Street flat'],
    ['পার্ক স্ট্রিট', 'Park Street'],
    60000,
    0.015,
  ),
  p(
    'stall-esplanade',
    'stall',
    67,
    -50,
    ['এসপ্ল্যানেড চা-এর দোকান', 'Esplanade cha stall'],
    ['এসপ্ল্যানেড', 'Esplanade'],
    5000,
    0.03,
  ),
  p(
    'stall-maidan',
    'stall',
    67,
    125,
    ['ময়দান চা-এর দোকান', 'Maidan cha stall'],
    ['ময়দান', 'Maidan'],
    9000,
    0.03,
  ),
];

export const propertyById = (id: string): PropertyDef | undefined =>
  PROPERTIES.find((q) => q.id === id);

/** Income stops piling up after this many days uncollected. */
export const MAX_PENDING_DAYS = 7;
export const WAKE_HOUR = 6;

export interface PropertiesSave {
  version: 1;
  owned: string[];
  pending: Record<string, number>;
}

export type BuyResult =
  | { ok: true; cost: number; rupees: number }
  | { ok: false; reason: 'unknown' | 'owned' | 'funds' };

export interface SleepResult {
  /** Game hours slept. */
  hours: number;
  /** True when the sleep crosses midnight (a new game day starts). */
  newDay: boolean;
}

/** Sleep until morning from a given hour of the day. */
export function sleepFrom(hour: number): SleepResult {
  const h = ((hour % 24) + 24) % 24;
  return h >= WAKE_HOUR
    ? { hours: 24 - h + WAKE_HOUR, newDay: true }
    : { hours: WAKE_HOUR - h, newDay: false };
}

/** Ownership and passive income. Pure: money is passed in, the new balance returned. */
export class PropertyLedger {
  private readonly owned = new Set<string>();
  private readonly pending = new Map<string, number>();

  has(id: string): boolean {
    return this.owned.has(id);
  }

  ownedList(): PropertyDef[] {
    return PROPERTIES.filter((q) => this.owned.has(q.id));
  }

  buy(id: string, money: number): BuyResult {
    const def = propertyById(id);
    if (!def) return { ok: false, reason: 'unknown' };
    if (this.owned.has(id)) return { ok: false, reason: 'owned' };
    if (!(money >= def.price)) return { ok: false, reason: 'funds' };
    this.owned.add(id);
    this.pending.set(id, 0);
    return { ok: true, cost: def.price, rupees: money - def.price };
  }

  /** A game day (or several) passed: every property earns. */
  accrue(days: number): void {
    if (!(days > 0)) return;
    for (const def of this.ownedList()) {
      const cap = def.incomePerDay * MAX_PENDING_DAYS;
      this.pending.set(
        def.id,
        Math.min(cap, (this.pending.get(def.id) ?? 0) + def.incomePerDay * days),
      );
    }
  }

  pendingOf(id: string): number {
    return Math.floor(this.pending.get(id) ?? 0);
  }

  totalPending(): number {
    return this.ownedList().reduce((s, q) => s + this.pendingOf(q.id), 0);
  }

  /** Takes the rent from one property; returns the rupees collected. */
  collect(id: string): number {
    if (!this.owned.has(id)) return 0;
    const n = this.pendingOf(id);
    this.pending.set(id, 0);
    return n;
  }

  collectAll(): number {
    return this.ownedList().reduce((s, q) => s + this.collect(q.id), 0);
  }

  /** Flats are rest points (you can sleep and save there). */
  canRestAt(id: string): boolean {
    return this.owned.has(id) && propertyById(id)?.kind === 'flat';
  }

  toJSON(): PropertiesSave {
    const pending: Record<string, number> = {};
    for (const id of this.owned) pending[id] = this.pendingOf(id);
    return { version: 1, owned: [...this.owned], pending };
  }

  /** Rebuilds from untrusted storage; unknown ids and bad numbers are dropped. */
  static fromJSON(raw: unknown): PropertyLedger {
    const l = new PropertyLedger();
    if (typeof raw !== 'object' || raw === null) return l;
    const r = raw as Record<string, unknown>;
    if (r['version'] !== 1 || !Array.isArray(r['owned'])) return l;
    const pend =
      typeof r['pending'] === 'object' && r['pending']
        ? (r['pending'] as Record<string, unknown>)
        : {};
    for (const id of r['owned'] as unknown[]) {
      const def = typeof id === 'string' ? propertyById(id) : undefined;
      if (!def) continue;
      l.owned.add(def.id);
      const v = pend[def.id];
      l.pending.set(
        def.id,
        isNum(v) ? Math.max(0, Math.min(v, def.incomePerDay * MAX_PENDING_DAYS)) : 0,
      );
    }
    return l;
  }
}
