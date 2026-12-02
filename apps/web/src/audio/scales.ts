/** Scale tables (semitones above the tonic) and pitch helpers. Pure, no Web Audio. */

export type ScaleName =
  | 'bhairavi'
  | 'yaman'
  | 'pilu'
  | 'bhupali'
  | 'ionian'
  | 'dorian'
  | 'mixolydian';

/**
 * Raga-inspired modes. These are plain interval tables, not renditions of any raga's melodic rules:
 * - bhairavi: flat 2nd, 3rd, 6th, 7th (Phrygian-like), calm and devotional.
 * - yaman: sharp 4th (Lydian-like), bright and open.
 * - pilu: flat 3rd and 6th with a natural 7th (harmonic-minor flavoured), light and folksy.
 * - bhupali: major pentatonic, the backbone of many folk tunes.
 */
export const SCALES: Readonly<Record<ScaleName, readonly number[]>> = {
  bhairavi: [0, 1, 3, 5, 7, 8, 10],
  yaman: [0, 2, 4, 6, 7, 9, 11],
  pilu: [0, 2, 3, 5, 7, 8, 11],
  bhupali: [0, 2, 4, 7, 9],
  ionian: [0, 2, 4, 5, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
};

/**
 * Semitone offset of a scale degree. Degrees run on past the octave (7 in a 7-note scale is the
 * tonic one octave up) and below zero (-1 is the note under the tonic).
 */
export function degreeToSemitone(scale: readonly number[], degree: number): number {
  const n = scale.length;
  const d = Math.round(degree);
  const octave = Math.floor(d / n);
  const idx = d - octave * n;
  return octave * 12 + (scale[idx] ?? 0);
}

export const midiToHz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** Frequency of `degree` in `scale` above a MIDI tonic. */
export function noteHz(scale: readonly number[], rootMidi: number, degree: number): number {
  return midiToHz(rootMidi + degreeToSemitone(scale, degree));
}

/** Stacked-thirds chord on a scale degree, e.g. chordDegrees(0, 4) = [0, 2, 4, 6]. */
export function chordDegrees(root: number, size = 3): number[] {
  return Array.from({ length: size }, (_, i) => root + i * 2);
}
