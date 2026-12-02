import { ALL_SPECS } from './vehicleSpecs';
import { isVehicleArt, parseStyle, type VehicleArt, type VehicleStyle } from './vehicleStyle';

/** Paint shop colours (names are Kolkata-flavoured). */
export const PAINT_COLORS: readonly { id: string; name: string; hex: number }[] = [
  { id: 'taxi-yellow', name: 'Taxi Yellow', hex: 0xf2b705 },
  { id: 'howrah-blue', name: 'Howrah Blue', hex: 0x1f5fa8 },
  { id: 'tram-cream', name: 'Tram Cream', hex: 0xf3ead2 },
  { id: 'durga-red', name: 'Durga Red', hex: 0xc62828 },
  { id: 'jute-green', name: 'Jute Green', hex: 0x2e7d32 },
  { id: 'marigold', name: 'Marigold', hex: 0xff9800 },
  { id: 'hilsa-silver', name: 'Hilsa Silver', hex: 0xb0bec5 },
  { id: 'rosogolla-white', name: 'Rosogolla White', hex: 0xf5f5f5 },
  { id: 'sindoor', name: 'Sindoor', hex: 0xe53935 },
  { id: 'kaash-magenta', name: 'Kaash Magenta', hex: 0xd81b60 },
];

/** Purchase prices in rupees. */
export const VEHICLE_PRICES: Readonly<Record<string, number>> = {
  bicycle: 1500,
  rickshaw: 3000,
  'cycle-rickshaw': 4500,
  'cycle-van': 6000,
  nouka: 8000,
  scooter: 18000,
  bike: 30000,
  toto: 45000,
  auto: 60000,
  victoria: 90000,
  taxi: 100000,
  ambassador: 120000,
  minibus: 150000,
  ambulance: 180000,
  truck: 200000,
  bus: 250000,
  ferry: 400000,
};

/** Paint shop price list in rupees. */
export const PAINT_PRICES = {
  repaint: 250,
  garland: 120,
  bell: 60,
  art: {
    none: 0,
    stripes: 200,
    flowers: 300,
    'maa-er-doa': 450,
    'horn-ok-please': 450,
  } as Record<VehicleArt, number>,
} as const;

export interface OwnedVehicle {
  uid: string;
  specId: string;
  style: VehicleStyle;
}

/** Persisted shape (JSON-safe). */
export interface GarageSave {
  version: 1;
  nextUid: number;
  owned: OwnedVehicle[];
  selected: string | null;
}

export type GarageFailure =
  | 'unknown-vehicle'
  | 'unknown-owned'
  | 'already-owned'
  | 'invalid-style'
  | 'insufficient-funds';

export type PurchaseResult =
  | { ok: true; vehicle: OwnedVehicle; cost: number; rupees: number }
  | { ok: false; reason: GarageFailure };

export type PaintResult =
  | { ok: true; vehicle: OwnedVehicle; cost: number; rupees: number }
  | { ok: false; reason: GarageFailure };

const cloneStyle = (s: VehicleStyle): VehicleStyle => ({ ...s, art: s.art ?? 'none' });

/** Factory style of a spec id (its paint, no extras), or null for an unknown id. */
export function factoryStyle(specId: string): VehicleStyle | null {
  const spec = ALL_SPECS[specId];
  return spec ? { color: spec.paint, garland: false, bell: false, art: 'none' } : null;
}

/** Price of changing `from` into `to` (removing extras is free). */
export function paintCost(from: VehicleStyle, to: VehicleStyle): number {
  let cost = 0;
  if (from.color !== to.color) cost += PAINT_PRICES.repaint;
  if (to.garland && !from.garland) cost += PAINT_PRICES.garland;
  if (to.bell && !from.bell) cost += PAINT_PRICES.bell;
  const a = to.art ?? 'none';
  if (a !== (from.art ?? 'none')) cost += PAINT_PRICES.art[a];
  return cost;
}

/**
 * The player's owned vehicles and their paint jobs. Pure logic: money is passed in and the new
 * balance returned, so the caller (game/save code) stays in charge of the wallet.
 */
export class Garage {
  private owned: OwnedVehicle[] = [];
  private nextUid = 1;
  private selectedUid: string | null = null;

  static readonly VERSION = 1 as const;

  list(): readonly OwnedVehicle[] {
    return this.owned;
  }

  get(uid: string): OwnedVehicle | undefined {
    return this.owned.find((v) => v.uid === uid);
  }

  /** The owned vehicle of a spec (one per spec). */
  bySpec(specId: string): OwnedVehicle | undefined {
    return this.owned.find((v) => v.specId === specId);
  }

  has(specId: string): boolean {
    return !!this.bySpec(specId);
  }

  get selected(): OwnedVehicle | null {
    return (this.selectedUid && this.get(this.selectedUid)) || null;
  }

  select(uid: string | null): boolean {
    if (uid !== null && !this.get(uid)) return false;
    this.selectedUid = uid;
    return true;
  }

  /** Price of a vehicle, or undefined when it is not for sale. */
  priceOf(specId: string): number | undefined {
    return VEHICLE_PRICES[specId];
  }

  buy(specId: string, rupees: number): PurchaseResult {
    const price = VEHICLE_PRICES[specId];
    const style = factoryStyle(specId);
    if (price === undefined || !style) return { ok: false, reason: 'unknown-vehicle' };
    if (this.has(specId)) return { ok: false, reason: 'already-owned' };
    if (!(rupees >= price)) return { ok: false, reason: 'insufficient-funds' };
    const vehicle: OwnedVehicle = { uid: `v${this.nextUid++}`, specId, style };
    this.owned.push(vehicle);
    this.selectedUid ??= vehicle.uid;
    return { ok: true, vehicle, cost: price, rupees: rupees - price };
  }

  /** Cost of restyling an owned vehicle (0 when nothing changes). */
  quote(uid: string, style: VehicleStyle): number | null {
    const v = this.get(uid);
    return v ? paintCost(v.style, style) : null;
  }

  /** Buys the paint job and applies it to the owned vehicle. */
  paint(uid: string, style: VehicleStyle, rupees: number): PaintResult {
    const v = this.get(uid);
    if (!v) return { ok: false, reason: 'unknown-owned' };
    const clean = parseStyle(style);
    if (!clean) return { ok: false, reason: 'invalid-style' };
    const cost = paintCost(v.style, clean);
    if (!(rupees >= cost)) return { ok: false, reason: 'insufficient-funds' };
    v.style = clean;
    return { ok: true, vehicle: v, cost, rupees: rupees - cost };
  }

  /** The style to apply when spawning an owned vehicle of this spec (null when not owned). */
  styleFor(specId: string): VehicleStyle | null {
    const v = this.bySpec(specId);
    return v ? cloneStyle(v.style) : null;
  }

  toJSON(): GarageSave {
    return {
      version: 1,
      nextUid: this.nextUid,
      owned: this.owned.map((v) => ({ ...v, style: cloneStyle(v.style) })),
      selected: this.selectedUid,
    };
  }

  /**
   * Rebuilds a garage from untrusted persisted data. Anything invalid is dropped (unknown spec
   * ids, bad styles, duplicates) so a corrupt save can never break the game; never throws.
   */
  static fromJSON(raw: unknown): Garage {
    const g = new Garage();
    if (typeof raw !== 'object' || raw === null) return g;
    const r = raw as Record<string, unknown>;
    if (r['version'] !== 1 || !Array.isArray(r['owned'])) return g;
    let maxUid = 0;
    for (const item of r['owned'] as unknown[]) {
      if (typeof item !== 'object' || item === null) continue;
      const o = item as Record<string, unknown>;
      const specId = o['specId'];
      const uid = o['uid'];
      if (typeof specId !== 'string' || typeof uid !== 'string' || !/^v\d{1,9}$/.test(uid))
        continue;
      if (!(specId in VEHICLE_PRICES) || g.has(specId) || g.get(uid)) continue;
      const style = parseStyle(o['style']);
      if (!style) continue;
      g.owned.push({ uid, specId, style });
      maxUid = Math.max(maxUid, Number(uid.slice(1)));
    }
    const next = r['nextUid'];
    g.nextUid = Math.max(
      maxUid + 1,
      typeof next === 'number' && Number.isInteger(next) && next > 0 ? Math.min(next, 1e9) : 1,
    );
    const sel = r['selected'];
    g.selectedUid = typeof sel === 'string' && g.get(sel) ? sel : (g.owned[0]?.uid ?? null);
    return g;
  }
}

/** Convenience for UI code validating a stored art name. */
export const artOrNone = (v: unknown): VehicleArt => (isVehicleArt(v) ? v : 'none');

// ---------------------------------------------------------------------------------------------
// Taxi stands
// ---------------------------------------------------------------------------------------------

export interface TaxiStandDef {
  id: string;
  name: string;
  /** Position of slot 0; further slots continue along (dx, dz). */
  x: number;
  z: number;
  /** Heading of spawned vehicles (forward = (sin h, 0, cos h)). */
  heading: number;
  slotStep: { dx: number; dz: number };
  /** 'road' stands are on land, 'boat' stands are jetties in the river. */
  kind: 'road' | 'boat';
  /** Vehicles available here to anyone. */
  spawnIds: string[];
}

export interface SpawnPoint {
  x: number;
  z: number;
  heading: number;
}

/** The existing parking lot: no new stand may sit in it (vehicles already live there). */
export const PARKING_LOT = { minX: 40, maxX: 70, minZ: 25, maxZ: 85 } as const;

export const inParkingLot = (x: number, z: number): boolean =>
  x >= PARKING_LOT.minX && x <= PARKING_LOT.maxX && z >= PARKING_LOT.minZ && z <= PARKING_LOT.maxZ;

export const TAXI_STANDS: readonly TaxiStandDef[] = [
  {
    id: 'bridge-east',
    name: 'Howrah Bridge (east end)',
    x: 76,
    z: 14,
    heading: Math.PI,
    slotStep: { dx: 4, dz: 0 },
    kind: 'road',
    spawnIds: ['taxi', 'ambassador', 'auto', 'toto', 'cycle-rickshaw', 'minibus'],
  },
  {
    id: 'maidan-edge',
    name: 'Maidan edge',
    x: 144,
    z: 100,
    heading: Math.PI / 2,
    slotStep: { dx: 0, dz: 5 },
    kind: 'road',
    spawnIds: ['victoria', 'ambassador', 'taxi', 'bicycle', 'scooter'],
  },
  {
    id: 'princep-ghat',
    name: 'Princep Ghat road',
    x: 84,
    z: -70,
    heading: Math.PI,
    slotStep: { dx: 0, dz: 5 },
    kind: 'road',
    spawnIds: ['cycle-van', 'rickshaw', 'auto', 'toto', 'bike', 'ambulance'],
  },
  {
    id: 'princep-jetty',
    name: 'Princep Ghat jetty',
    x: 28,
    z: -70,
    heading: Math.PI,
    slotStep: { dx: 0, dz: 20 },
    kind: 'boat',
    spawnIds: ['nouka', 'ferry'],
  },
];

/** Spawn point definitions and what can be hired or fetched at each. */
export class TaxiStand {
  constructor(readonly stands: readonly TaxiStandDef[] = TAXI_STANDS) {}

  get(standId: string): TaxiStandDef | undefined {
    return this.stands.find((s) => s.id === standId);
  }

  /**
   * Vehicle ids available at a stand: its public list plus the player's owned vehicles that suit
   * it (road vehicles at road stands, boats at jetties). Unknown stand: empty list.
   */
  spawnableAt(standId: string, garage?: Garage): string[] {
    const stand = this.get(standId);
    if (!stand) return [];
    const ids = new Set(stand.spawnIds);
    for (const v of garage?.list() ?? []) {
      if (ALL_SPECS[v.specId]?.category === (stand.kind === 'boat' ? 'boat' : 'road'))
        ids.add(v.specId);
    }
    return [...ids];
  }

  /** World position/heading of a slot (0-based) at a stand. */
  spawnPoint(standId: string, slot = 0): SpawnPoint | null {
    const s = this.get(standId);
    if (!s) return null;
    return { x: s.x + s.slotStep.dx * slot, z: s.z + s.slotStep.dz * slot, heading: s.heading };
  }

  /** Nearest stand to a point within `reach` metres (slot 0), or null. */
  nearest(x: number, z: number, reach = 12): TaxiStandDef | null {
    let best: TaxiStandDef | null = null;
    let bd = reach;
    for (const s of this.stands) {
      const d = Math.hypot(s.x - x, s.z - z);
      if (d <= bd) {
        bd = d;
        best = s;
      }
    }
    return best;
  }
}
