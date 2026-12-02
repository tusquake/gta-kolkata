import { describe, expect, it } from 'vitest';
import { computeSkyState } from '../world/timeOfDay';
import { Weather, applyWeather } from './weather';

describe('Weather', () => {
  it('eases rain towards the target and back', () => {
    const w = new Weather('clear', false);
    w.setMode('monsoon');
    for (let i = 0; i < 30; i++) w.update(1);
    expect(w.rain).toBeGreaterThan(0.99);
    w.setMode('clear');
    for (let i = 0; i < 30; i++) w.update(1);
    expect(w.rain).toBeLessThan(0.01);
  });

  it('changes by itself when auto is on', () => {
    const w = new Weather('monsoon', true, () => 0);
    for (let i = 0; i < 400; i++) w.update(1);
    expect(w.mode).not.toBe('monsoon');
  });

  it('cycles through all modes', () => {
    const w = new Weather('clear', false);
    expect([w.cycle(), w.cycle(), w.cycle()]).toEqual(['drizzle', 'monsoon', 'clear']);
  });
});

describe('applyWeather', () => {
  it('returns the same state in dry weather and an overcast one in rain', () => {
    const noon = computeSkyState(12);
    expect(applyWeather(noon, 0)).toBe(noon);
    const wet = applyWeather(noon, 1);
    expect(wet.sunIntensity).toBeLessThan(noon.sunIntensity * 0.5);
    expect(wet.fogFar).toBeLessThan(noon.fogFar);
  });
});
