import { describe, expect, it, vi } from 'vitest';
import {
  CRIME_HEAT,
  DECAY_PER_SECOND,
  LOST_SIGHT_SECONDS,
  STAR_HEAT,
  WantedLevel,
  crimeFromChaosReason,
  policeUnits,
  starsForHeat,
} from './wanted';

describe('stars', () => {
  it('maps heat to 0-5 stars at the thresholds', () => {
    expect(starsForHeat(0)).toBe(0);
    expect(starsForHeat(STAR_HEAT[0] - 0.01)).toBe(0);
    STAR_HEAT.forEach((t, i) => expect(starsForHeat(t)).toBe(i + 1));
    expect(starsForHeat(9999)).toBe(5);
  });
  it('maps chaos reasons to crimes', () => {
    expect(crimeFromChaosReason('pedestrian')).toBe('vehicle-hit');
    expect(crimeFromChaosReason('red light')).toBe('red-light');
    expect(crimeFromChaosReason('borrowed a car')).toBe('carjack');
    expect(crimeFromChaosReason('crash')).toBe('crash');
    expect(crimeFromChaosReason('whatever')).toBeNull();
  });
  it('sends more units with more stars', () => {
    expect(policeUnits(0)).toEqual({ cars: 0, foot: 0 });
    expect(policeUnits(1).cars).toBe(1);
    expect(policeUnits(5).cars).toBeGreaterThan(policeUnits(2).cars);
    expect(policeUnits(99)).toEqual(policeUnits(5));
  });
});

describe('WantedLevel', () => {
  it('raises stars with crimes and notifies', () => {
    const onChange = vi.fn();
    const w = new WantedLevel({ onChange });
    w.crime('assault');
    w.crime('assault'); // 12 heat = 1 star
    expect(w.stars).toBe(1);
    expect(onChange).toHaveBeenCalledWith(1, 0);
    w.crime('carjack');
    expect(w.stars).toBeGreaterThanOrEqual(2);
  });
  it('ignores crimes at sacred places', () => {
    const w = new WantedLevel();
    expect(w.crime('hit-police', { sacred: true })).toBe(0);
    expect(w.stars).toBe(0);
  });
  it('treats a single red light as nothing but repeated ones as a case', () => {
    const w = new WantedLevel();
    w.crime('red-light');
    w.crime('red-light');
    expect(w.stars).toBe(0);
    w.crime('red-light');
    expect(w.stars).toBe(1);
  });
  it('forgets old red lights', () => {
    const w = new WantedLevel();
    w.crime('red-light');
    w.crime('red-light');
    w.update(120, true);
    w.crime('red-light');
    expect(w.stars).toBe(0);
  });
  it('does not decay while seen, decays after losing the police', () => {
    const w = new WantedLevel();
    w.setStars(3);
    w.update(60, true);
    expect(w.stars).toBe(3);
    w.update(LOST_SIGHT_SECONDS - 1, false);
    expect(w.stars).toBe(3);
    w.update(2, false);
    const h = w.heat;
    w.update(5, false);
    expect(w.heat).toBeCloseTo(h - 5 * DECAY_PER_SECOND);
    w.update(1000, false);
    expect(w.stars).toBe(0);
    expect(w.heat).toBe(0);
  });
  it('a new crime resets the out-of-sight timer', () => {
    const w = new WantedLevel();
    w.setStars(2);
    w.update(9, false);
    w.crime('crash');
    w.update(9, false);
    expect(w.lostProgress).toBeLessThan(1);
  });
  it('setStars and clear work, clamped', () => {
    const w = new WantedLevel();
    w.setStars(9);
    expect(w.stars).toBe(5);
    w.setStars(-2);
    expect(w.stars).toBe(0);
    w.setStars(4);
    w.clear();
    expect(w.stars).toBe(0);
  });
  it('caps heat so five stars decay in reasonable time', () => {
    const w = new WantedLevel();
    for (let i = 0; i < 50; i++) w.crime('carjack');
    expect(w.stars).toBe(5);
    expect(w.heat).toBeLessThanOrEqual(STAR_HEAT[4] + 20);
    expect(CRIME_HEAT.carjack).toBeGreaterThan(0);
  });
});
