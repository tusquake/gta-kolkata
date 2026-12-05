import { describe, expect, it } from 'vitest';
import { ALL_SPECS } from '../vehicles/vehicleSpecs';
import { pavementNear, pavementPoints } from './pavement';
import { ROADS } from '../world/roadData';
import {
  Damage,
  FUEL_STATIONS,
  FuelTank,
  PRICE_PER_LITRE,
  REPAIR_SHOPS,
  affordableLitres,
  capacityOf,
  fuelCost,
  isPowered,
  siteAt,
} from './fuel';

describe('fuel', () => {
  it('only motor road vehicles are powered', () => {
    expect(isPowered(ALL_SPECS['taxi']!)).toBe(true);
    expect(isPowered(ALL_SPECS['bus']!)).toBe(true);
    expect(isPowered(ALL_SPECS['bicycle']!)).toBe(false);
    expect(isPowered(ALL_SPECS['cycle-rickshaw']!)).toBe(false);
    expect(isPowered(ALL_SPECS['nouka']!)).toBe(false);
    expect(isPowered(ALL_SPECS['victoria']!)).toBe(false);
  });

  it('burns faster at speed and runs dry', () => {
    expect(FuelTank.burnRate(80, 1)).toBeGreaterThan(FuelTank.burnRate(20, 1));
    expect(FuelTank.burnRate(80, 0)).toBeLessThan(FuelTank.burnRate(80, 1));
    const t = new FuelTank(10, 1);
    for (let i = 0; i < 2000 && !t.empty; i++) t.burn(1, 60, 1);
    expect(t.empty).toBe(true);
    expect(t.level).toBe(0);
  });

  it('a tank lasts several minutes of driving', () => {
    const t = new FuelTank(capacityOf('taxi'), 1);
    let s = 0;
    while (!t.empty) {
      t.burn(1, 50, 1);
      s++;
    }
    expect(s).toBeGreaterThan(8 * 60);
  });

  it('fills no more than the tank holds and prices are cheap', () => {
    const t = new FuelTank(30, 0.5);
    expect(t.fill(100)).toBeCloseTo(15);
    expect(t.fraction).toBe(1);
    expect(t.fill(5)).toBe(0);
    expect(fuelCost(30)).toBe(30 * PRICE_PER_LITRE);
    expect(new FuelTank(30, 0).fullCost()).toBeLessThanOrEqual(150);
  });

  it('limits litres by money', () => {
    const t = new FuelTank(30, 0);
    expect(affordableLitres(t, 9)).toBe(3);
    expect(affordableLitres(t, 0)).toBe(0);
    expect(affordableLitres(t, 10000)).toBe(30);
  });

  it('damage accumulates, caps and is repaired for money', () => {
    const d = new Damage();
    expect(d.repairCost()).toBe(0);
    d.hit(8);
    expect(d.value).toBeGreaterThan(10);
    expect(d.repairCost()).toBeGreaterThan(0);
    d.hit(1000);
    expect(d.value).toBe(100);
    d.repair();
    expect(d.value).toBe(0);
  });

  it('has 6+ stations on real roads and repair shops', () => {
    expect(FUEL_STATIONS.length).toBeGreaterThanOrEqual(6);
    expect(REPAIR_SHOPS.length).toBeGreaterThanOrEqual(2);
    const ground = ROADS.filter((r) => r.kind !== 'bridge');
    for (const s of [...FUEL_STATIONS, ...REPAIR_SHOPS]) {
      let near = Infinity;
      for (const r of ground)
        for (let i = 0; i + 1 < r.points.length; i++) {
          const [ax, , az] = r.points[i]!;
          const [bx, , bz] = r.points[i + 1]!;
          const l2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
          const t = Math.max(
            0,
            Math.min(1, ((s.x - ax) * (bx - ax) + (s.z - az) * (bz - az)) / l2),
          );
          near = Math.min(near, Math.hypot(s.x - (ax + t * (bx - ax)), s.z - (az + t * (bz - az))));
        }
      expect(near, s.id).toBeLessThan(4);
    }
    expect(siteAt(FUEL_STATIONS, 58, -300)?.id).toBe('fs-strand-north');
    expect(siteAt(FUEL_STATIONS, 0, 0)).toBeNull();
  });
});

describe('pavement', () => {
  it('lies beside roads, off the river', () => {
    const pts = pavementPoints();
    expect(pts.length).toBeGreaterThan(200);
    expect(pts.every((p) => Math.abs(p.x) >= 46)).toBe(true);
    const near = pavementNear(67, -300);
    expect(Math.hypot(near.x - 67, near.z + 300)).toBeLessThan(15);
  });
});
