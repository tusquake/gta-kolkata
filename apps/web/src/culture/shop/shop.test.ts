import { describe, expect, it } from 'vitest';
import { Shop } from './Shop';
import { SHOP_ITEMS } from './items';
import type { Wallet } from '../food/FoodSystem';
import type { KV } from '../storage';

const mem = (): KV => {
  const data: Record<string, string> = {};
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
};
const wallet = (money: number): Wallet & { money: number } => {
  const w = {
    money,
    getMoney: () => w.money,
    spend: (a: number) => (w.money >= a ? ((w.money -= a), true) : false),
  };
  return w;
};

describe('shop catalogue', () => {
  it('has the required clothes and the NPC accessory, no vehicle paint', () => {
    const ids = SHOP_ITEMS.map((i) => i.id);
    for (const id of [
      'casual',
      'dhuti-panjabi',
      'lal-paar-saree',
      'kurta-pyjama',
      'school-jacket',
      'college-jacket',
      'shankha-pola',
    ]) {
      expect(ids).toContain(id);
    }
    expect(new Set(ids).size).toBe(ids.length);
    expect(SHOP_ITEMS.find((i) => i.id === 'shankha-pola')).toMatchObject({
      slot: 'npc-accessory',
      target: 'npc',
    });
    expect(SHOP_ITEMS.some((i) => /paint/i.test(i.id))).toBe(false);
    for (const i of SHOP_ITEMS) {
      expect(i.bengali).toMatch(/[ঀ-৿]/);
      expect(i.description.bn).toMatch(/[ঀ-৿]/);
    }
  });
});

describe('Shop', () => {
  it('starts with free items owned and the casual outfit equipped', () => {
    const s = new Shop({ wallet: wallet(0), storage: mem() });
    expect(s.isOwned('casual') && s.isOwned('school-jacket') && s.isOwned('college-jacket')).toBe(
      true,
    );
    expect(s.equippedIn('outfit')?.id).toBe('casual');
  });
  it('buys via the wallet callbacks', () => {
    const w = wallet(700);
    const s = new Shop({ wallet: w, storage: mem() });
    expect(s.buy('nope')).toEqual({ ok: false, reason: 'unknown-item' });
    expect(s.buy('lal-paar-saree')).toEqual({ ok: false, reason: 'no-money' });
    expect(w.money).toBe(700);
    expect(s.buy('dhuti-panjabi').ok).toBe(true);
    expect(w.money).toBe(100);
    expect(s.buy('dhuti-panjabi')).toEqual({ ok: false, reason: 'already-owned' });
    expect(s.buy('college-jacket')).toEqual({ ok: false, reason: 'already-owned' });
  });
  it('equips one outfit at a time and requires ownership', () => {
    const s = new Shop({ wallet: wallet(1000), storage: mem() });
    expect(s.equip('dhuti-panjabi')).toEqual({ ok: false, reason: 'not-owned' });
    s.buy('dhuti-panjabi');
    s.equip('dhuti-panjabi');
    expect(s.equippedIn('outfit')?.id).toBe('dhuti-panjabi');
    expect(s.isEquipped('casual')).toBe(false);
    s.equip('college-jacket');
    expect(s.isEquipped('dhuti-panjabi')).toBe(false);
    expect(s.unequip('college-jacket')).toBe(true);
    expect(s.equippedIn('outfit')?.id).toBe('casual');
  });
  it('lets accessories and NPC accessories be toggled independently', () => {
    const s = new Shop({ wallet: wallet(1000), storage: mem() });
    s.buy('gamchha');
    s.buy('shankha-pola');
    s.equip('gamchha');
    s.equip('shankha-pola');
    expect(s.equippedIn('accessory')?.id).toBe('gamchha');
    expect(s.isEquipped('shankha-pola')).toBe(true);
    s.buy('sunglasses');
    s.equip('sunglasses');
    expect(s.isEquipped('gamchha')).toBe(false);
    expect(s.isEquipped('shankha-pola')).toBe(true);
  });
  it('persists and validates stored data', () => {
    const st = mem();
    const a = new Shop({ wallet: wallet(2000), storage: st });
    a.buy('kurta-pyjama');
    a.equip('kurta-pyjama');
    const b = new Shop({ wallet: wallet(0), storage: st });
    expect(b.isOwned('kurta-pyjama')).toBe(true);
    expect(b.equippedIn('outfit')?.id).toBe('kurta-pyjama');
    st.setItem(
      'gta-kolkata:culture:shop',
      JSON.stringify({
        version: 1,
        owned: ['ghost', 'tant-saree'],
        equipped: ['tant-saree', 'dhuti-panjabi', 'ghost'],
      }),
    );
    const c = new Shop({ wallet: wallet(0), storage: st });
    expect(c.isOwned('tant-saree')).toBe(true);
    expect(c.isOwned('dhuti-panjabi')).toBe(false);
    expect(c.equippedIn('outfit')?.id).toBe('tant-saree');
    st.setItem('gta-kolkata:culture:shop', '{oops');
    expect(new Shop({ wallet: wallet(0), storage: st }).equippedIn('outfit')?.id).toBe('casual');
  });
  it('calls onChange', () => {
    let n = 0;
    const s = new Shop({ wallet: wallet(500), storage: mem(), onChange: () => n++ });
    s.buy('gamchha');
    s.equip('gamchha');
    expect(n).toBe(2);
  });
});
