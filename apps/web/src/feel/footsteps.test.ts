import { describe, expect, it } from 'vitest';
import {
  RUN_STRIDE,
  StrideClock,
  VoiceLimiter,
  footstepGain,
  stepInterval,
  strideLength,
  WALK_STRIDE,
} from './footsteps';

describe('stride timing', () => {
  it('walking steps are slower than running steps', () => {
    expect(stepInterval(2.5)).toBeGreaterThan(stepInterval(6));
    expect(strideLength(2.5)).toBe(WALK_STRIDE);
    expect(strideLength(6)).toBe(RUN_STRIDE);
  });
  it('standing still never steps', () => {
    expect(stepInterval(0)).toBe(Infinity);
    const c = new StrideClock();
    for (let i = 0; i < 100; i++) expect(c.advance(0.016, 0, true)).toBe(-1);
  });
  it('steps once per stride distance and alternates feet', () => {
    const c = new StrideClock();
    const feet: number[] = [];
    // 3 m/s for 5 s = 15 m = about 19 walk strides.
    for (let i = 0; i < 500; i++) {
      const s = c.advance(0.01, 3, true);
      if (s >= 0) feet.push(s);
    }
    expect(feet.length).toBeGreaterThanOrEqual(18);
    expect(feet.length).toBeLessThanOrEqual(21);
    feet.slice(1).forEach((f, i) => expect(f).not.toBe(feet[i]));
  });
  it('no steps in the air, and a huge dt cannot burst', () => {
    const c = new StrideClock();
    expect(c.advance(1, 5, false)).toBe(-1);
    let n = 0;
    for (let i = 0; i < 10; i++) if (c.advance(5, 5, true) >= 0) n++;
    expect(n).toBeLessThanOrEqual(10);
  });
});

describe('footstep loudness', () => {
  const base = { surface: 'wood', speed: 3, calm: false, sacred: false } as const;
  it('calm and sacred are quieter, running louder, grass softer than wood', () => {
    expect(footstepGain({ ...base, calm: true })).toBeLessThan(footstepGain(base));
    expect(footstepGain({ ...base, sacred: true })).toBeLessThan(footstepGain(base));
    expect(footstepGain({ ...base, speed: 6 })).toBeGreaterThan(footstepGain(base));
    expect(footstepGain({ ...base, surface: 'grass' })).toBeLessThan(footstepGain(base));
  });
});

describe('VoiceLimiter', () => {
  it('caps concurrent sounds and frees them when they end', () => {
    const l = new VoiceLimiter(2);
    expect(l.tryAcquire(0, 1)).toBe(true);
    expect(l.tryAcquire(0.1, 1)).toBe(true);
    expect(l.tryAcquire(0.2, 1)).toBe(false);
    expect(l.tryAcquire(1.05, 1)).toBe(true);
    expect(l.active).toBe(2);
  });
});
