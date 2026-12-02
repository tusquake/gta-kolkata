import { describe, expect, it } from 'vitest';
import { SCALES, chordDegrees, degreeToSemitone, midiToHz, noteHz } from './scales';

describe('scale tables', () => {
  it('start on the tonic, ascend strictly and stay inside the octave', () => {
    for (const [name, s] of Object.entries(SCALES)) {
      expect(s[0], name).toBe(0);
      for (let i = 1; i < s.length; i++) expect(s[i]!, name).toBeGreaterThan(s[i - 1]!);
      expect(s[s.length - 1]!, name).toBeLessThan(12);
    }
  });

  it('has the characteristic intervals of the raga-inspired modes', () => {
    expect(SCALES.bhairavi.slice(0, 3)).toEqual([0, 1, 3]); // komal re and ga
    expect(SCALES.yaman[3]).toBe(6); // tivra ma
    expect(SCALES.pilu).toContain(11);
    expect(SCALES.pilu).toContain(3);
    expect(SCALES.bhupali).toHaveLength(5);
  });
});

describe('degreeToSemitone', () => {
  it('wraps degrees across octaves in both directions', () => {
    const s = SCALES.ionian;
    expect(degreeToSemitone(s, 0)).toBe(0);
    expect(degreeToSemitone(s, 4)).toBe(7);
    expect(degreeToSemitone(s, 7)).toBe(12);
    expect(degreeToSemitone(s, 9)).toBe(16);
    expect(degreeToSemitone(s, -1)).toBe(-1);
    expect(degreeToSemitone(s, -7)).toBe(-12);
    expect(degreeToSemitone(SCALES.bhupali, 5)).toBe(12);
    expect(degreeToSemitone(SCALES.bhupali, -1)).toBe(-3);
  });
});

describe('pitch helpers', () => {
  it('converts MIDI to Hz', () => {
    expect(midiToHz(69)).toBeCloseTo(440, 6);
    expect(midiToHz(57)).toBeCloseTo(220, 6);
  });
  it('maps degree to frequency', () => {
    expect(noteHz(SCALES.ionian, 57, 7)).toBeCloseTo(440, 6);
    expect(noteHz(SCALES.yaman, 62, 0)).toBeCloseTo(midiToHz(62), 6);
  });
  it('stacks thirds', () => {
    expect(chordDegrees(1, 4)).toEqual([1, 3, 5, 7]);
    expect(chordDegrees(0)).toEqual([0, 2, 4]);
  });
});
