import { describe, expect, it } from 'vitest';
import { computeSkyState } from '../timeOfDay';
import { applyMist, mistByHour, mistIntensity, mistZone } from './mist';

describe('mist', () => {
  it('only exists in the early morning and is gone by 09:00', () => {
    expect(mistByHour(3)).toBe(0);
    expect(mistByHour(6)).toBe(1);
    expect(mistByHour(8)).toBeGreaterThan(0);
    expect(mistByHour(8)).toBeLessThan(1);
    expect(mistByHour(9)).toBe(0);
    expect(mistByHour(15)).toBe(0);
  });
  it('is monotonic as it fades from 07:00 to 09:00', () => {
    let prev = 1;
    for (let h = 7; h <= 9; h += 0.1) {
      const m = mistByHour(h);
      expect(m).toBeLessThanOrEqual(prev + 1e-9);
      prev = m;
    }
  });
  it('wraps the hour', () => {
    expect(mistByHour(30)).toBe(mistByHour(6));
  });
  it('hugs the river and the Maidan and not the far streets', () => {
    expect(mistZone(0, 0)).toBe(1);
    expect(mistZone(210, 100)).toBe(1);
    expect(mistZone(400, -300)).toBe(0);
    expect(mistZone(70, 0)).toBeGreaterThan(0.5);
  });
  it('rain washes it away', () => {
    expect(mistIntensity(6, 0, 0, 0)).toBe(1);
    expect(mistIntensity(6, 0, 0, 1)).toBe(0);
  });
  it('applyMist shortens the view and is the identity at 0', () => {
    const s = computeSkyState(6);
    expect(applyMist(s, 0)).toBe(s);
    const m = applyMist(s, 1);
    expect(m.fogFar).toBeLessThan(s.fogFar);
    expect(m.fogNear).toBeLessThan(s.fogNear);
  });
});
