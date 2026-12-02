import { describe, expect, it } from 'vitest';
import { FOODS, FOOD_BY_ID, FOOD_TRAIL_TARGET } from './foods';
import { FoodSystem, type Wallet } from './FoodSystem';
import { StaminaState } from './StaminaState';
import { dayOfYear } from '../calendar/seasons';
import type { KV } from '../storage';

function memStorage(): KV & { data: Record<string, string> } {
  const data: Record<string, string> = {};
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
}
function wallet(money: number): Wallet & { money: number } {
  const w = {
    money,
    getMoney: () => w.money,
    spend: (a: number) => {
      if (w.money < a) return false;
      w.money -= a;
      return true;
    },
  };
  return w;
}
const SUMMER = dayOfYear(5, 10);
const WINTER = dayOfYear(1, 10);
const MONSOON = dayOfYear(7, 20);

describe('food catalogue', () => {
  it('has 15+ foods with Bengali names, unique ids and valid numbers', () => {
    expect(FOODS.length).toBeGreaterThanOrEqual(20);
    expect(new Set(FOODS.map((f) => f.id)).size).toBe(FOODS.length);
    for (const f of FOODS) {
      expect(f.bengali).toMatch(/[ঀ-৿]/);
      expect(f.description.bn).toMatch(/[ঀ-৿]/);
      expect(f.price).toBeGreaterThan(0);
      expect(f.stamina).toBeGreaterThan(0);
      expect(f.stamina).toBeLessThanOrEqual(100);
    }
    for (const id of [
      'rosogolla',
      'ilish-bhapa',
      'nolen-gur-ice-cream',
      'cha-bhar',
      'daab',
      'biryani',
      'payesh',
      'pantua',
    ]) {
      expect(FOOD_BY_ID[id]).toBeDefined();
    }
  });
});

describe('FoodSystem', () => {
  it('filters foods by season', () => {
    const fs = new FoodSystem({ storage: memStorage() });
    expect(fs.availableFoods('sheet').map((f) => f.id)).toContain('nolen-gur-ice-cream');
    expect(fs.availableFoods('grishmo').map((f) => f.id)).not.toContain('nolen-gur-ice-cream');
    expect(fs.availableFoods('borsha').map((f) => f.id)).toContain('ilish-bhapa');
    expect(fs.availableFoods('sheet').map((f) => f.id)).not.toContain('ilish-bhapa');
    expect(fs.availableFoods('sheet').map((f) => f.id)).not.toContain('daab');
  });
  it('checks price, season and deducts money', () => {
    const w = wallet(100);
    const fs = new FoodSystem({ wallet: w, storage: memStorage() });
    expect(fs.eat('nope', SUMMER)).toEqual({ ok: false, reason: 'unknown-food' });
    expect(fs.eat('nolen-gur-ice-cream', SUMMER)).toEqual({ ok: false, reason: 'unavailable' });
    expect(fs.eat('ilish-bhapa', MONSOON)).toEqual({ ok: false, reason: 'no-money' });
    expect(w.money).toBe(100);
    const r = fs.eat('rosogolla', SUMMER);
    expect(r.ok && r.firstTime).toBe(true);
    expect(w.money).toBe(85);
  });
  it('restores stamina, capped at 100', () => {
    const fs = new FoodSystem({ storage: memStorage() });
    fs.stamina.set(50);
    const r = fs.eat('luchi-alur-dom', SUMMER);
    expect(r.ok && r.staminaRestored).toBe(30);
    expect(fs.stamina.value).toBe(80);
    fs.eat('biryani', SUMMER);
    fs.eat('biryani', SUMMER);
    expect(fs.stamina.value).toBe(100);
  });
  it('tracks the distinct food trail and fires callbacks once', () => {
    const first: string[] = [];
    let completed = 0;
    const fs = new FoodSystem({
      storage: memStorage(),
      onFirstEat: (f) => first.push(f.id),
      onTrailComplete: () => completed++,
    });
    fs.eat('rosogolla', SUMMER);
    fs.eat('rosogolla', SUMMER);
    expect(fs.trailCount).toBe(1);
    for (const f of FOODS) {
      // eat everything that is available in at least one of the three test days
      for (const day of [SUMMER, WINTER, MONSOON]) if (fs.eat(f.id, day).ok) break;
    }
    expect(fs.trailCount).toBe(FOODS.length);
    expect(fs.trailComplete()).toBe(true);
    expect(FOODS.length).toBeGreaterThanOrEqual(FOOD_TRAIL_TARGET);
    expect(completed).toBe(1);
    expect(first.length).toBe(FOODS.length);
  });
  it('persists and validates stored data', () => {
    const st = memStorage();
    const a = new FoodSystem({ storage: st });
    a.stamina.set(40);
    a.eat('jilipi', SUMMER);
    const b = new FoodSystem({ storage: st });
    expect(b.foodsEaten.has('jilipi')).toBe(true);
    expect(b.stamina.value).toBe(49);
    st.setItem(
      'gta-kolkata:culture:food',
      '{"version":1,"stamina":"x","eaten":["ghost","pantua",5]}',
    );
    const c = new FoodSystem({ storage: st });
    expect([...c.foodsEaten]).toEqual(['pantua']);
    expect(c.stamina.value).toBe(100);
    st.setItem('gta-kolkata:culture:food', '{broken');
    expect(new FoodSystem({ storage: st }).trailCount).toBe(0);
  });
  it('survives a throwing storage', () => {
    const bad: KV = {
      getItem: () => {
        throw new Error('no');
      },
      setItem: () => {
        throw new Error('no');
      },
    };
    const fs = new FoodSystem({ storage: bad });
    expect(fs.eat('pantua', SUMMER).ok).toBe(true);
  });
  it('decays stamina while sprinting and driving hard, recovers while idle', () => {
    const fs = new FoodSystem({ storage: memStorage() });
    fs.update(5, 'sprinting');
    expect(fs.stamina.value).toBe(70);
    fs.update(10, 'drivingHard');
    expect(fs.stamina.value).toBe(55);
    fs.update(5, 'idle');
    expect(fs.stamina.value).toBe(70);
  });
});

describe('StaminaState', () => {
  it('exhausts at zero and recovers past the threshold', () => {
    const s = new StaminaState(10);
    expect(s.canSprint()).toBe(true);
    s.update(2, 'sprinting');
    expect(s.value).toBe(0);
    expect(s.canSprint()).toBe(false);
    expect(s.speedFactor()).toBeCloseTo(0.6);
    s.restore(10);
    expect(s.canSprint()).toBe(false); // 10% < 20%
    s.restore(15);
    expect(s.canSprint()).toBe(true);
  });
  it('clamps and ignores bad input', () => {
    const s = new StaminaState(500);
    expect(s.value).toBe(100);
    s.drain(-5);
    s.update(-1, 'sprinting');
    s.set(NaN);
    expect(s.value).toBe(0);
    expect(s.speedFactor()).toBeLessThanOrEqual(1);
  });
});
