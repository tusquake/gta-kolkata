import { describe, expect, it } from 'vitest';
import { Dhak, dhakGain } from './dhak';

describe('dhakGain', () => {
  it('is loud close, quiet far and silent beyond range', () => {
    expect(dhakGain(0)).toBe(1);
    expect(dhakGain(30)).toBeGreaterThan(dhakGain(60));
    expect(dhakGain(90)).toBe(0);
    expect(dhakGain(Infinity)).toBe(0);
    expect(dhakGain(-5)).toBe(1);
  });
  it('is harmless without Web Audio', () => {
    const d = new Dhak();
    expect(() => {
      d.update(1, 1);
      d.update(1, 0);
      d.dispose();
    }).not.toThrow();
  });
});
