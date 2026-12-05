/**
 * Street-performer tunes (CR04), played with the music sequencer's own instruments. Each call
 * schedules one short phrase (about 4 s) of the busker's kind; the hub repeats it while you are
 * near. `buskPhrase` is pure data so it can be tested; `playBusk` turns it into sound.
 */
import { MEL, PERC, type MelInst, type PercInst, type SynthEnv } from './instruments';

export type BuskKind = 'dhak' | 'baul' | 'mime';

export interface BuskNote {
  /** Seconds from the start of the phrase. */
  t: number;
  inst: PercInst | MelInst;
  /** Percussion stroke code (dhak: d D k K, kashor: x o). */
  code?: string;
  /** Pitch in Hz for melodic instruments. */
  freq?: number;
  dur?: number;
  vel: number;
}

export const BUSK_PHRASE_SECONDS = 4;

// A pentatonic-ish set (Hz) around D4 for the baul's ektara and the magic man's bansuri.
const D = [293.7, 330, 370, 440, 493.9, 587.3];

/** One phrase of the busker's tune. */
export function buskPhrase(kind: BuskKind): BuskNote[] {
  const n: BuskNote[] = [];
  if (kind === 'dhak') {
    // Eight-beat dhak pattern with the kansor clashing on the off-beats.
    const strokes = ['D', 'k', 'd', 'k', 'D', 'd', 'K', 'k'];
    for (let bar = 0; bar < 2; bar++)
      strokes.forEach((code, i) => {
        const t = bar * 2 + i * 0.25;
        n.push({ t, inst: 'dhak', code, vel: i % 4 === 0 ? 1 : 0.7 });
        if (i % 2 === 1) n.push({ t, inst: 'kashor', code: i === 7 ? 'o' : 'x', vel: 0.6 });
      });
  } else if (kind === 'baul') {
    // Ektara drone-and-pluck under a simple rising and falling line.
    const line = [0, 2, 3, 2, 4, 3, 2, 0];
    line.forEach((deg, i) => {
      n.push({ t: i * 0.5, inst: 'ektara', freq: D[deg]!, dur: 0.5, vel: 0.9 });
      if (i % 2 === 0) n.push({ t: i * 0.5, inst: 'ektara', freq: D[0]! / 2, dur: 0.9, vel: 0.6 });
    });
  } else {
    // Playful bansuri trill with a little brush-drum for the trick.
    const line = [3, 4, 3, 5, 4, 3, 2, 3];
    line.forEach((deg, i) =>
      n.push({ t: i * 0.5, inst: 'bansuri', freq: D[deg]!, dur: 0.45, vel: 0.8 }),
    );
    for (let i = 0; i < 4; i++) n.push({ t: i, inst: 'brush', code: 'x', vel: 0.7 });
  }
  return n;
}

/** Schedules a phrase at audio time `t0`; `gain` (0..1) scales every note. */
export function playBusk(env: SynthEnv, t0: number, kind: BuskKind, gain: number): void {
  for (const note of buskPhrase(kind)) {
    const t = t0 + note.t;
    const vel = note.vel * gain;
    if (note.freq !== undefined) MEL[note.inst as MelInst](env, t, note.freq, note.dur ?? 0.4, vel);
    else PERC[note.inst as PercInst](env, t, note.code ?? 'x', vel, 293.7);
  }
}
