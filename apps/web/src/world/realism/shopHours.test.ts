import { describe, expect, it } from 'vitest';
import { SHOP_KINDS, isOpen, openFraction, weekdayOf } from './shopHours';

describe('shop hours', () => {
  it('all shops are open at noon on a weekday', () => {
    for (const k of SHOP_KINDS) expect(isOpen(12, 2, k)).toBe(true);
  });
  it('all shops are shut at 03:00', () => {
    for (const k of SHOP_KINDS) expect(isOpen(3, 2, k)).toBe(false);
    expect(openFraction(3, 2)).toBe(0);
  });
  it('tea stalls open at dawn before the book shops', () => {
    expect(isOpen(5.6, 3, 'tea')).toBe(true);
    expect(isOpen(5.6, 3, 'books')).toBe(false);
  });
  it('pharmacies stay open later than hardware shops', () => {
    expect(isOpen(21.5, 3, 'pharmacy')).toBe(true);
    expect(isOpen(21.5, 3, 'hardware')).toBe(false);
  });
  it('Sunday evenings are quieter than weekday evenings', () => {
    expect(openFraction(19.5, 0)).toBeLessThan(openFraction(19.5, 3));
    expect(isOpen(19, 0, 'books')).toBe(false);
    expect(isOpen(19, 1, 'books')).toBe(true);
  });
  it('festivals keep shops open later', () => {
    expect(isOpen(23, 3, 'sweets')).toBe(false);
    expect(isOpen(23, 3, 'sweets', true)).toBe(true);
    expect(isOpen(23.99, 3, 'sweets', true)).toBe(true);
  });
  it('places of worship and pandals are never closed', () => {
    for (const t of ['worship', 'pandal', 'festival'] as const) {
      for (let h = 0; h < 24; h += 0.5)
        for (let d = 0; d < 7; d++) expect(isOpen(h, d, t)).toBe(true);
    }
  });
  it('wraps hours outside 0..24', () => {
    expect(isOpen(36, 3, 'general')).toBe(isOpen(12, 3, 'general'));
    expect(isOpen(-2, 3, 'general')).toBe(isOpen(22, 3, 'general'));
  });
  it('weekday maths: 1 Jan 2026 is Thursday and the cycle repeats', () => {
    expect(weekdayOf(2026, 1)).toBe(4);
    expect(weekdayOf(2026, 4)).toBe(0);
    expect(weekdayOf(2026, 8)).toBe(weekdayOf(2026, 1));
    expect(weekdayOf(2027, 1)).toBe(5);
    expect(weekdayOf(2025, 365)).toBe(3);
  });
});
