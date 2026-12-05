import { describe, expect, it } from 'vitest';
import { EVERYDAY_ID, OUTFITS, OUTFITS_KEY, OutfitBook, outfitPrice, toneOf } from './outfits';

const memory = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
};
const wallet = (start: number) => {
  const w = {
    money: () => start,
    spend: (n: number) => (start >= n ? ((start -= n), true) : false),
  };
  return w;
};

describe('outfit catalogue', () => {
  it('lists ten original outfits with unique ids, prices and bilingual names', () => {
    expect(OUTFITS).toHaveLength(10);
    expect(new Set(OUTFITS.map((o) => o.id)).size).toBe(10);
    for (const o of OUTFITS) {
      expect(o.price).toBeGreaterThan(0);
      expect(o.bn.length).toBeGreaterThan(0);
      expect(o.en.length).toBeGreaterThan(0);
    }
    const styles = new Set(OUTFITS.map((o) => o.look.style));
    for (const s of ['kurta', 'saree', 'lungi', 'dhuti', 'shirt', 'tshirt'])
      expect(styles.has(s as never)).toBe(true);
  });

  it('is cheaper with a good reputation and dearer with a bad one', () => {
    expect(outfitPrice(1000, 0)).toBe(1000);
    expect(outfitPrice(1000, 100)).toBe(800);
    expect(outfitPrice(1000, 50)).toBe(900);
    expect(outfitPrice(1000, -100)).toBe(1200);
    expect(outfitPrice(1000, 9999)).toBe(800);
    expect(outfitPrice(1000, NaN)).toBe(1000);
  });

  it('knows how each outfit reads to people', () => {
    expect(toneOf('vintage-suit')).toBe('formal');
    expect(toneOf('tracksuit')).toBe('sporty');
    expect(toneOf(EVERYDAY_ID)).toBe('plain');
  });
});

describe('OutfitBook', () => {
  it('buys with reputation pricing, refuses repeats and an empty purse', () => {
    const book = new OutfitBook(memory());
    const w = wallet(1000);
    expect(book.buy('nope', w)).toEqual({ ok: false, reason: 'unknown' });
    expect(book.buy('vintage-suit', w)).toEqual({ ok: false, reason: 'no-money' });
    expect(book.buy('panjabi-white', w, 100)).toEqual({ ok: true, cost: 480 });
    expect(w.money()).toBe(520);
    expect(book.buy('panjabi-white', w)).toEqual({ ok: false, reason: 'owned' });
  });

  it('equips only owned outfits and the free everyday clothes', () => {
    const book = new OutfitBook(memory());
    expect(book.equip('tracksuit')).toBe(false);
    book.buy('tracksuit', wallet(900));
    expect(book.equip('tracksuit')).toBe(true);
    expect(book.equipped).toBe('tracksuit');
    expect(book.equip(EVERYDAY_ID)).toBe(true);
    expect(book.equipped).toBe(EVERYDAY_ID);
  });

  it('persists what you own and wear, ignoring junk in storage', () => {
    const kv = memory();
    const a = new OutfitBook(kv);
    a.buy('casual-tee', wallet(500));
    a.equip('casual-tee');
    const b = new OutfitBook(kv);
    expect(b.has('casual-tee')).toBe(true);
    expect(b.equipped).toBe('casual-tee');
    kv.setItem(OUTFITS_KEY, JSON.stringify({ owned: ['ghost', 7], equipped: 'ghost' }));
    const c = new OutfitBook(kv);
    expect(c.ownedIds).toEqual([]);
    expect(c.equipped).toBe(EVERYDAY_ID);
    kv.setItem(OUTFITS_KEY, '{not json');
    expect(new OutfitBook(kv).equipped).toBe(EVERYDAY_ID);
  });

  it('lists rows with owned and worn flags and the reputation price', () => {
    const book = new OutfitBook(memory());
    book.buy('tracksuit', wallet(900));
    book.equip('tracksuit');
    const rows = book.rows(50);
    expect(rows).toHaveLength(11);
    expect(rows[0]).toMatchObject({ id: EVERYDAY_ID, owned: true, equipped: false });
    expect(rows.find((r) => r.id === 'tracksuit')).toMatchObject({
      owned: true,
      equipped: true,
      price: 450,
    });
    expect(rows.find((r) => r.id === 'laal-paar')).toMatchObject({ owned: false, price: 1260 });
  });
});
