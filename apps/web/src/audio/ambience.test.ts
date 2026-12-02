import { describe, expect, it } from 'vitest';
import {
  AmbienceLayer,
  DEFAULT_ENGINE,
  MURMUR_CLEAR,
  ambienceLevels,
  type AmbienceInput,
} from './ambience';
import { distanceGain, engineFrequency, engineGain } from './audioMath';
import { FakeAudioContext } from './testing/fakeAudio';

const base: AmbienceInput = {
  zone: 'general',
  rain: 0,
  night: 0,
  driving: false,
  speed: 0,
  throttle: 0,
  calm: false,
};
const lv = (o: Partial<AmbienceInput> = {}) => ambienceLevels({ ...base, ...o });

describe('ambienceLevels', () => {
  it('keeps the open-street murmur around a quarter of the old crowd bed', () => {
    const oldClear = 0.05 + 0.04; // old formula, no rain
    expect(lv().murmur).toBeCloseTo(MURMUR_CLEAR, 9);
    expect(lv().murmur / oldClear).toBeLessThanOrEqual(0.26);
    expect(lv({ rain: 1 }).murmur).toBeLessThan(lv().murmur);
  });

  it('is louder only near stalls, crossings and markets, quieter at temples and river', () => {
    expect(lv({ zone: 'hogg-market' }).murmur).toBeGreaterThan(lv().murmur * 2);
    expect(lv({ zone: 'gariahat-crossing' }).murmur).toBeGreaterThan(lv().murmur);
    expect(lv({ zone: 'belur-math' }).murmur).toBeLessThan(lv().murmur / 3);
    expect(lv({ zone: 'princep-ghat' }).river).toBeGreaterThan(0);
    expect(lv({ zone: 'hogg-market' }).river).toBe(0);
    // never more than about half of the old level even in the busiest zone
    expect(lv({ zone: 'hogg-market' }).murmur).toBeLessThan(0.06);
  });

  it('plays crickets only at night, very softly, never in rain or markets', () => {
    expect(lv({ night: 0 }).crickets).toBe(0);
    expect(lv({ night: 0.4 }).crickets).toBe(0);
    const night = lv({ night: 1 }).crickets;
    expect(night).toBeGreaterThan(0);
    expect(night).toBeLessThanOrEqual(0.006);
    expect(lv({ night: 1, rain: 1 }).crickets).toBe(0);
    expect(lv({ night: 1, zone: 'hogg-market' }).crickets).toBeLessThan(night);
  });

  it('keeps rain gentle and tied to the weather', () => {
    expect(lv({ rain: 0 }).rain).toBe(0);
    expect(lv({ rain: 1 }).rain).toBeLessThanOrEqual(0.14);
    expect(lv({ rain: 0.5 }).rain).toBeCloseTo(lv({ rain: 1 }).rain / 2, 9);
  });

  it('makes the engine lower than before and silent on foot', () => {
    expect(lv().engineGain).toBe(0);
    const d = lv({ driving: true, speed: 15, throttle: 1 });
    expect(d.engineHz).toBeLessThan(engineFrequency(15, 1));
    expect(d.engineGain).toBeLessThan(engineGain(true, 15, 1));
    expect(d.engineGain).toBeGreaterThan(0);
    expect(lv({ driving: true, speed: 0 }).engineHz).toBe(DEFAULT_ENGINE.idleHz);
  });

  it('honours a per-vehicle engine profile', () => {
    const e = lv({
      driving: true,
      speed: 10,
      engine: { idleHz: 30, hzPerMs: 5, wave: 'square', gain: 2 },
    });
    expect(e.engineHz).toBe(30 + 50);
    expect(e.engineWave).toBe('square');
    expect(e.engineGain).toBeCloseTo(lv({ driving: true, speed: 10 }).engineGain * 2, 9);
  });

  it('calm mode reduces every layer further', () => {
    const a = lv({ rain: 0.6, night: 1, driving: true, speed: 10, zone: 'princep-ghat' });
    const c = lv({
      rain: 0.6,
      night: 1,
      driving: true,
      speed: 10,
      zone: 'princep-ghat',
      calm: true,
    });
    expect(c.murmur).toBeLessThan(a.murmur);
    expect(c.rain).toBeLessThan(a.rain);
    expect(c.crickets).toBeLessThan(a.crickets);
    expect(c.engineGain).toBeLessThan(a.engineGain);
    expect(c.river).toBeLessThan(a.river);
  });

  it('still uses the shared distance falloff helper unchanged', () => {
    expect(distanceGain(0, 10, 100)).toBe(1);
  });
});

describe('AmbienceLayer', () => {
  it('applies levels to the node gains', () => {
    const ctx = new FakeAudioContext();
    const bus = ctx.createGain();
    const layer = new AmbienceLayer(
      ctx.asContext,
      bus as unknown as AudioNode,
      ctx.createBuffer(1, 10, 8000) as never,
    );
    const l = lv({
      rain: 1,
      night: 1,
      zone: 'princep-ghat',
      driving: true,
      speed: 20,
      throttle: 1,
    });
    layer.apply(l);
    expect(layer.gains).toEqual({
      rain: l.rain,
      murmur: l.murmur,
      crickets: l.crickets,
      river: l.river,
      engine: l.engineGain,
    });
    // the sum of all ambience layers at their loudest stays far below full scale
    const loud = lv({ rain: 1, zone: 'hogg-market', driving: true, speed: 30, throttle: 1 });
    expect(loud.murmur + loud.rain + loud.engineGain + loud.river).toBeLessThan(0.35);
  });
});
