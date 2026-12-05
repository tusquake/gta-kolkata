import { describe, expect, it } from 'vitest';
import {
  DeliveryGig,
  payFor,
  tipForHeat,
  timeLimitFor as delLimit,
  type Restaurant,
} from './deliveryGig';
import { TaxiGig, baseFare, tipFor, timeLimitFor, type TaxiContext } from './taxiGig';

const dest = { id: 'd', x: 300, z: 0, name: { bn: 'গন্তব্য', en: 'Dest' } };
const mkTaxi = () =>
  new TaxiGig({ rand: () => 0.5, pickSpot: () => ({ x: 100, z: 0 }), pickDestination: () => dest });
const ctx = (x: number, z: number, speedKmh = 0, inTaxi = true): TaxiContext => ({
  x,
  z,
  speedKmh,
  inTaxi,
});

describe('taxi gig', () => {
  it('does nothing while off, and hails only after going on duty in a taxi', () => {
    const g = mkTaxi();
    expect(g.update(100, ctx(0, 0))).toEqual([]);
    g.setDuty(true);
    expect(g.update(100, ctx(0, 0, 0, false))).toEqual([]);
    const ev = g.update(20, ctx(0, 0));
    expect(ev[0]?.type).toBe('hail');
    expect(g.state).toBe('hailing');
    expect(g.target()).toEqual({ x: 100, z: 0 });
  });

  it('picks up, delivers and pays fare + tip, building a streak', () => {
    const g = mkTaxi();
    g.setDuty(true);
    g.update(20, ctx(0, 0));
    expect(g.update(0.1, ctx(100, 0, 30))[0]).toBeUndefined(); // too fast to board
    expect(g.update(0.1, ctx(100, 0, 3))[0]?.type).toBe('pickup');
    expect(g.state).toBe('ride');
    const ev = g.update(5, ctx(300, 0, 2));
    const d = ev[0]!;
    expect(d.type).toBe('delivered');
    if (d.type === 'delivered') {
      expect(d.fare).toBe(baseFare(200));
      expect(d.tip).toBeGreaterThan(50);
      expect(d.total).toBe(d.fare + d.tip + d.streakBonus);
      expect(d.streak).toBe(1);
    }
    expect(g.trips).toBe(1);
    // second trip gets a streak bonus
    g.update(20, ctx(0, 0));
    g.update(0.1, ctx(100, 0, 3));
    const e2 = g.update(5, ctx(300, 0, 2))[0]!;
    if (e2.type === 'delivered') expect(e2.streakBonus).toBeGreaterThan(0);
  });

  it('crashes and red lights cut the tip and the streak', () => {
    expect(tipFor(60, 60, 0)).toBeGreaterThan(tipFor(60, 60, 2));
    expect(tipFor(0, 60, 5)).toBe(0);
    const g = mkTaxi();
    g.setDuty(true);
    g.update(20, ctx(0, 0));
    g.update(0.1, ctx(100, 0, 3));
    g.noteCrash();
    g.noteRedLight();
    const d = g.update(5, ctx(300, 0, 2))[0]!;
    expect(d.type).toBe('delivered');
    expect(g.streak).toBe(0);
  });

  it('fails when late or when the passenger is abandoned', () => {
    const g = mkTaxi();
    g.setDuty(true);
    g.update(20, ctx(0, 0));
    g.update(0.1, ctx(100, 0, 3));
    expect(g.update(timeLimitFor(200) + 1, ctx(150, 0, 40))[0]).toEqual({
      type: 'failed',
      reason: 'late',
    });
    expect(g.state).toBe('waiting');
    g.update(20, ctx(0, 0));
    g.update(0.1, ctx(100, 0, 3));
    expect(g.update(11, ctx(150, 0, 0, false))[0]).toEqual({ type: 'failed', reason: 'left-cab' });
  });

  it('an unanswered hail expires', () => {
    const g = mkTaxi();
    g.setDuty(true);
    g.update(20, ctx(0, 0));
    expect(g.update(101, ctx(0, 0))[0]).toEqual({ type: 'failed', reason: 'expired' });
  });
});

const rest: Restaurant = {
  id: 'r',
  x: 0,
  z: 0,
  name: { bn: 'দোকান', en: 'Shop' },
  dish: { bn: 'খাবার', en: 'Food' },
};
const mkDel = () =>
  new DeliveryGig({
    rand: () => 0.5,
    pickRestaurant: () => rest,
    pickCustomer: () => ({ x: 200, z: 0 }),
  });

describe('delivery gig', () => {
  it('runs offer -> pickup -> delivery', () => {
    const g = mkDel();
    g.setOnline(true);
    expect(g.update(10, { x: 50, z: 50 })[0]?.type).toBe('order');
    expect(g.state).toBe('toPickup');
    expect(g.update(1, { x: 3, z: 0 })[0]?.type).toBe('pickedUp');
    const ev = g.update(5, { x: 200, z: 0 })[0]!;
    expect(ev.type).toBe('delivered');
    if (ev.type === 'delivered') expect(ev.total).toBe(payFor(200) + ev.tip);
    expect(g.deliveries).toBe(1);
  });

  it('food gets cold so the tip falls, and late orders fail', () => {
    expect(tipForHeat(100)).toBeGreaterThan(tipForHeat(50));
    expect(tipForHeat(0)).toBe(0);
    const fast = mkDel();
    fast.setOnline(true);
    fast.update(10, { x: 50, z: 50 });
    fast.update(1, { x: 0, z: 0 });
    const a = fast.update(10, { x: 200, z: 0 })[0]!;
    const slow = mkDel();
    slow.setOnline(true);
    slow.update(10, { x: 50, z: 50 });
    slow.update(1, { x: 0, z: 0 });
    for (let i = 0; i < 80; i++) slow.update(1, { x: 100, z: 0 });
    const b = slow.update(1, { x: 200, z: 0 })[0]!;
    if (a.type === 'delivered' && b.type === 'delivered') expect(b.tip).toBeLessThan(a.tip);
    const late = mkDel();
    late.setOnline(true);
    late.update(10, { x: 50, z: 50 });
    late.update(1, { x: 0, z: 0 });
    expect(late.update(delLimit(200) + 1, { x: 100, z: 0 })[0]).toEqual({
      type: 'failed',
      reason: 'late',
    });
  });

  it('can be cancelled and goes offline cleanly', () => {
    const g = mkDel();
    g.setOnline(true);
    g.update(10, { x: 50, z: 50 });
    expect(g.cancel()[0]).toEqual({ type: 'failed', reason: 'cancelled' });
    g.setOnline(false);
    expect(g.state).toBe('off');
    expect(g.target()).toBeNull();
  });
});
