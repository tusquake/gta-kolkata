import { describe, expect, it } from 'vitest';
import { OPEN_CUTOFF, interiorContext, interiorTarget } from './interior';

describe('interior muffling', () => {
  it('open air by default, cabin in a closed vehicle, tunnel in the metro', () => {
    expect(interiorContext({})).toBe('open');
    expect(interiorContext({ vehicle: null })).toBe('open');
    expect(interiorContext({ vehicle: 'taxi' })).toBe('cabin');
    expect(interiorContext({ vehicle: 'bus' })).toBe('cabin');
    expect(interiorContext({ vehicle: 'bike' })).toBe('open');
    expect(interiorContext({ vehicle: 'rickshaw' })).toBe('open');
    expect(interiorContext({ zone: 'metro' })).toBe('tunnel');
    expect(interiorContext({ metro: true, vehicle: 'taxi' })).toBe('tunnel');
    expect(interiorContext({ tram: true })).toBe('cabin');
  });
  it('cutoffs: open is unfiltered, interiors are muffled, only tunnels get reverb', () => {
    expect(interiorTarget('open').cutoff).toBe(OPEN_CUTOFF);
    expect(interiorTarget('cabin').cutoff).toBeLessThan(3000);
    expect(interiorTarget('tunnel').cutoff).toBeLessThan(interiorTarget('cabin').cutoff);
    expect(interiorTarget('cabin').reverb).toBe(0);
    expect(interiorTarget('tunnel').reverb).toBeGreaterThan(0);
    expect(interiorTarget('tunnel').reverb).toBeLessThan(0.5);
    expect(interiorTarget('open').reverb).toBe(0);
  });
  it('a cabin opens up slightly with speed', () => {
    expect(interiorTarget('cabin', 25).cutoff).toBeGreaterThan(interiorTarget('cabin', 0).cutoff);
  });
});
