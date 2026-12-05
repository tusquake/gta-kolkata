import { describe, expect, it } from 'vitest';
import { FOOD_BY_ID } from '../culture/food/foods';
import { siteById } from '../world/landmarkSites';
import { FOOD_QUEST, FoodQuest } from './foodQuest';

describe('food quest data', () => {
  it('has the eight dishes with real foods and real landmarks', () => {
    expect(FOOD_QUEST).toHaveLength(8);
    expect(new Set(FOOD_QUEST.map((q) => q.id)).size).toBe(8);
    for (const q of FOOD_QUEST) {
      expect(FOOD_BY_ID[q.foodId], q.foodId).toBeDefined();
      expect(FOOD_BY_ID[q.foodId]!.seasons).toBe('all');
      expect(siteById(q.spotId), q.spotId).toBeDefined();
      expect(q.name.bn).toMatch(/[ঀ-৿]/);
      expect(q.tip.bn).toMatch(/[ঀ-৿]/);
    }
  });
});

describe('FoodQuest', () => {
  const spotOf = (id: string) => (id === 'shahid-minar' ? { x: 0, z: 0, radius: 10 } : undefined);
  it('finds candidates in range and tastes each once', () => {
    const q = new FoodQuest();
    expect(q.candidatesAt(3, 3, spotOf).map((c) => c.id)).toEqual(['jhalmuri']);
    expect(q.candidatesAt(50, 50, spotOf)).toEqual([]);
    expect(q.taste('jhalmuri')).toBe(true);
    expect(q.taste('jhalmuri')).toBe(false);
    expect(q.candidatesAt(3, 3, spotOf)).toEqual([]);
    expect(q.taste('nope')).toBe(false);
    expect(q.count).toBe(1);
  });
  it('completes after all eight and pays once', () => {
    const q = new FoodQuest();
    expect(q.claim()).toBe(false);
    for (const f of FOOD_QUEST) q.taste(f.id);
    expect(q.complete).toBe(true);
    expect(q.claim()).toBe(true);
    expect(q.claim()).toBe(false);
  });
  it('persists and ignores junk', () => {
    const q = new FoodQuest();
    q.taste('cha');
    const r = new FoodQuest();
    r.restore(JSON.parse(JSON.stringify(q)));
    expect(r.has('cha')).toBe(true);
    r.restore({ done: ['bogus', 3] });
    expect(r.count).toBe(0);
    r.restore(7);
  });
});
