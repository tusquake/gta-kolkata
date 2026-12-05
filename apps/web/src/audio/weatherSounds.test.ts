import { describe, expect, it } from 'vitest';
import { thunderShape } from './weatherSounds';

describe('thunder shape', () => {
  it('distant thunder rolls longer and sounds duller', () => {
    const near = thunderShape(300);
    const far = thunderShape(3800);
    expect(far.duration).toBeGreaterThan(near.duration);
    expect(far.cutoff).toBeLessThan(near.cutoff);
  });
  it('clamps beyond the range', () => {
    expect(thunderShape(1e6)).toEqual(thunderShape(4000));
    expect(thunderShape(-5)).toEqual(thunderShape(0));
  });
});
