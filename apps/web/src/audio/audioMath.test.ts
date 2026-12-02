import { describe, expect, it } from 'vitest';
import {
  DHAK_PATTERN,
  distanceGain,
  engineFrequency,
  engineGain,
  stepsPerSecond,
} from './audioMath';

describe('distanceGain', () => {
  it('is 1 close, 0 far and decreasing in between', () => {
    expect(distanceGain(5, 10, 100)).toBe(1);
    expect(distanceGain(150, 10, 100)).toBe(0);
    expect(distanceGain(40, 10, 100)).toBeGreaterThan(distanceGain(70, 10, 100));
  });
});

describe('dhak', () => {
  it('has 16 steps using only 0/1/2 and at least one of each hit type', () => {
    expect(DHAK_PATTERN).toHaveLength(16);
    expect(DHAK_PATTERN.every((s) => s >= 0 && s <= 2)).toBe(true);
    expect(DHAK_PATTERN).toContain(1);
    expect(DHAK_PATTERN).toContain(2);
  });
  it('converts bpm to steps per second', () => {
    expect(stepsPerSecond(120)).toBe(8);
  });
});

describe('engine', () => {
  it('pitch rises with speed and is silent when not driving', () => {
    expect(engineFrequency(20, 0)).toBeGreaterThan(engineFrequency(0, 0));
    expect(engineGain(false, 20, 1)).toBe(0);
    expect(engineGain(true, 20, 1)).toBeGreaterThan(engineGain(true, 0, 0));
  });
});
