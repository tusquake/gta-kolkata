import { describe, expect, it } from 'vitest';
import { TOUR_SLIDES, TourState, hasSeenTour, markTourSeen } from './welcomeTourData';

const mem = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
};

describe('welcome tour data', () => {
  it('has bilingual slides with three lines and some keys each', () => {
    expect(TOUR_SLIDES.length).toBeGreaterThanOrEqual(6);
    expect(new Set(TOUR_SLIDES.map((s) => s.id)).size).toBe(TOUR_SLIDES.length);
    for (const s of TOUR_SLIDES) {
      expect(s.bengali && s.english && s.icon).toBeTruthy();
      expect(s.lines).toHaveLength(3);
      expect(s.keys.length).toBeGreaterThan(0);
    }
  });
  it('mentions the headline features', () => {
    const text = TOUR_SLIDES.map((s) => s.lines.join(' ') + s.keys.join(' ')).join(' ');
    for (const word of ['Metro', 'lathi', 'Raater Shohor', 'Puja', 'gamepad', 'mission log']) {
      expect(text.toLowerCase()).toContain(word.toLowerCase());
    }
  });
});

describe('TourState', () => {
  it('walks forward and back within bounds', () => {
    const t = new TourState(3);
    expect(t.isFirst).toBe(true);
    expect(t.next()).toBe(true);
    expect(t.next()).toBe(true);
    expect(t.isLast).toBe(true);
    expect(t.next()).toBe(false);
    t.prev();
    t.prev();
    t.prev();
    expect(t.index).toBe(0);
    t.next();
    t.reset();
    expect(t.index).toBe(0);
  });
});

describe('seen flag', () => {
  it('is false until marked, then persists', () => {
    const store = mem();
    expect(hasSeenTour(store)).toBe(false);
    markTourSeen(store);
    expect(hasSeenTour(store)).toBe(true);
  });
  it('survives unavailable storage', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(hasSeenTour(broken)).toBe(false);
    expect(() => markTourSeen(broken)).not.toThrow();
    expect(hasSeenTour(null)).toBe(false);
  });
});
