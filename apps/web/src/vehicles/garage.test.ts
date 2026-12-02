import { describe, expect, it } from 'vitest';
import {
  Garage,
  PAINT_COLORS,
  PAINT_PRICES,
  PARKING_LOT,
  TAXI_STANDS,
  TaxiStand,
  VEHICLE_PRICES,
  inParkingLot,
  paintCost,
} from './garage';
import { ALL_SPECS } from './vehicleSpecs';
import { parseStyle } from './vehicleStyle';

describe('Garage', () => {
  it('prices every vehicle and only known ids', () => {
    for (const id of Object.keys(VEHICLE_PRICES)) expect(ALL_SPECS[id]).toBeDefined();
    for (const id of Object.keys(ALL_SPECS)) expect(VEHICLE_PRICES[id]).toBeGreaterThan(0);
    expect(PAINT_COLORS.length).toBeGreaterThanOrEqual(6);
  });

  it('buys with enough rupees, deducts the price and refuses otherwise', () => {
    const g = new Garage();
    expect(g.buy('bicycle', 100)).toEqual({ ok: false, reason: 'insufficient-funds' });
    expect(g.buy('hoverboard', 1e9)).toEqual({ ok: false, reason: 'unknown-vehicle' });
    const r = g.buy('bicycle', 2000);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.cost).toBe(1500);
      expect(r.rupees).toBe(500);
      expect(r.vehicle.style.color).toBe(ALL_SPECS['bicycle']!.paint);
    }
    expect(g.has('bicycle')).toBe(true);
    expect(g.buy('bicycle', 99999)).toEqual({ ok: false, reason: 'already-owned' });
    expect(g.selected?.specId).toBe('bicycle');
  });

  it('quotes and applies paint jobs; removing extras is free', () => {
    const g = new Garage();
    const bought = g.buy('taxi', 1e6);
    if (!bought.ok) throw new Error('buy failed');
    const uid = bought.vehicle.uid;
    const fancy = { color: 0xc62828, garland: true, bell: true, art: 'maa-er-doa' as const };
    const expected =
      PAINT_PRICES.repaint +
      PAINT_PRICES.garland +
      PAINT_PRICES.bell +
      PAINT_PRICES.art['maa-er-doa'];
    expect(g.quote(uid, fancy)).toBe(expected);
    expect(g.paint(uid, fancy, expected - 1)).toEqual({ ok: false, reason: 'insufficient-funds' });
    expect(g.get(uid)!.style.garland).toBe(false);
    const done = g.paint(uid, fancy, expected + 10);
    expect(done.ok && done.rupees).toBe(10);
    expect(g.styleFor('taxi')).toEqual(fancy);
    expect(paintCost(fancy, { ...fancy, garland: false, bell: false, art: 'none' })).toBe(0);
    expect(g.paint('nope', fancy, 1e6)).toEqual({ ok: false, reason: 'unknown-owned' });
    expect(g.paint(uid, { ...fancy, color: -5 }, 1e6)).toEqual({
      ok: false,
      reason: 'invalid-style',
    });
    expect(g.styleFor('bus')).toBeNull();
  });

  it('round-trips through JSON', () => {
    const g = new Garage();
    g.buy('scooter', 1e6);
    const t = g.buy('toto', 1e6);
    if (!t.ok) throw new Error();
    g.paint(t.vehicle.uid, { color: 0x123456, garland: true, bell: false, art: 'flowers' }, 1e6);
    g.select(t.vehicle.uid);
    const copy = Garage.fromJSON(JSON.parse(JSON.stringify(g.toJSON())));
    expect(copy.toJSON()).toEqual(g.toJSON());
    expect(copy.selected?.specId).toBe('toto');
    const next = copy.buy('auto', 1e6);
    expect(next.ok && next.vehicle.uid).toBe('v3');
  });

  it('validates persisted data and never throws on garbage', () => {
    for (const bad of [null, 5, 'x', [], {}, { version: 2, owned: [] }, { version: 1, owned: 3 }]) {
      expect(Garage.fromJSON(bad).list()).toHaveLength(0);
    }
    const g = Garage.fromJSON({
      version: 1,
      nextUid: -3,
      selected: 'ghost',
      owned: [
        { uid: 'v1', specId: 'bike', style: { color: 0xff0000, garland: false, bell: true } },
        { uid: 'v1', specId: 'bus', style: { color: 0, garland: false, bell: false } }, // dup uid
        { uid: 'v2', specId: 'bike', style: { color: 0, garland: false, bell: false } }, // dup spec
        { uid: 'v3', specId: 'spaceship', style: { color: 0, garland: false, bell: false } },
        { uid: 'v4', specId: 'bus', style: { color: 1e9, garland: false, bell: false } }, // colour
        { uid: 'v5', specId: 'bus', style: { color: 5, garland: 'yes', bell: false } },
        {
          uid: 'v6',
          specId: 'bus',
          style: { color: 5, garland: true, bell: false, art: 'graffiti' },
        },
        { uid: '../../x', specId: 'bus', style: { color: 5, garland: true, bell: false } },
        {
          uid: 'v7',
          specId: 'truck',
          style: { color: 5, garland: true, bell: false, art: 'stripes' },
        },
        42,
      ],
    });
    expect(g.list().map((v) => v.specId)).toEqual(['bike', 'truck']);
    expect(g.list()[0]!.style.art).toBe('none');
    expect(g.selected?.uid).toBe('v1');
    const b = g.buy('bus', 1e6);
    expect(b.ok && b.vehicle.uid).toBe('v8'); // never collides with a restored uid
  });

  it('parseStyle accepts the optional art field', () => {
    expect(parseStyle({ color: 1, garland: false, bell: false })?.art).toBe('none');
    expect(parseStyle({ color: 1.5, garland: false, bell: false })).toBeNull();
  });
});

describe('TaxiStand', () => {
  const stands = new TaxiStand();

  it('keeps every slot of every stand out of the parking lot', () => {
    expect(PARKING_LOT).toEqual({ minX: 40, maxX: 70, minZ: 25, maxZ: 85 });
    for (const s of TAXI_STANDS) {
      for (let slot = 0; slot < 6; slot++) {
        if (s.kind === 'boat') continue;
        const p = stands.spawnPoint(s.id, slot)!;
        expect(inParkingLot(p.x, p.z)).toBe(false);
      }
    }
    expect(inParkingLot(50, 30)).toBe(true);
  });

  it('puts road stands on the east bank and boat stands inside the river', () => {
    for (const s of TAXI_STANDS) {
      if (s.kind === 'road') expect(s.x).toBeGreaterThan(40);
      else
        for (let i = 0; i < 3; i++)
          expect(Math.abs(stands.spawnPoint(s.id, i)!.x)).toBeLessThan(30);
    }
    expect(stands.get('bridge-east')!.x).toBeGreaterThan(70);
    expect(TAXI_STANDS.length).toBeGreaterThanOrEqual(3);
  });

  it('lists spawnable vehicles per stand and adds owned ones that fit', () => {
    expect(stands.spawnableAt('bridge-east')).toContain('taxi');
    expect(stands.spawnableAt('nowhere')).toEqual([]);
    for (const s of TAXI_STANDS)
      for (const id of stands.spawnableAt(s.id)) expect(ALL_SPECS[id]).toBeDefined();
    const g = new Garage();
    g.buy('bicycle', 1e6);
    g.buy('nouka', 1e6);
    const road = stands.spawnableAt('bridge-east', g);
    expect(road).toContain('bicycle');
    expect(road).not.toContain('nouka');
    expect(new Set(road).size).toBe(road.length);
    const water = stands.spawnableAt('princep-jetty', g);
    expect(water).toContain('nouka');
    expect(water).not.toContain('bicycle');
  });

  it('finds the nearest stand', () => {
    const p = stands.spawnPoint('maidan-edge')!;
    expect(stands.nearest(p.x + 2, p.z)?.id).toBe('maidan-edge');
    expect(stands.nearest(-300, -300)).toBeNull();
  });
});
