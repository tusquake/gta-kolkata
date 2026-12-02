/**
 * Original looping compositions stored as note/pattern data (no audio files, no existing melodies).
 *
 * Notation
 * - Percussion pattern: one character per sixteenth step, '.' = rest, spaces and '|' ignored. The
 *   pattern repeats until the loop ends, so its length must divide the loop length.
 * - Melodic notes: whitespace-separated tokens `degree[,degree...]/length[@velocity]`; `_/n` is a
 *   rest. Degrees index the track's scale (see scales.ts), lengths are in sixteenth steps. Parts are
 *   written start to finish, so their total length must equal the loop length (seamless loop).
 */
import type { MelInst, PercInst } from './instruments';
import { makeTempoCurve } from './sequencer';
import type { ScaleName } from './scales';

export const STEPS_PER_BAR = 16;

export interface PercPart {
  inst: PercInst;
  pattern: string;
  /** Velocity multiplier 0..1. */
  gain?: number;
}

export interface MelPart {
  inst: MelInst;
  notes: string;
  gain?: number;
  /** Semitone shift added to the track root for this part (e.g. 12 = one octave up). */
  oct?: number;
}

export interface TrackDef {
  id: string;
  bengali: string;
  english: string;
  bpm: number;
  bars: number;
  mode: ScaleName;
  /** MIDI note of the tonic. */
  rootMidi: number;
  swing?: number;
  /** [bar, bpm] anchors; tempo is interpolated linearly between them across the loop. */
  tempoMap?: ReadonlyArray<readonly [number, number]>;
  /** Track-level loudness 0..1 (before bus volume). */
  level: number;
  /** Quiet enough for Calm mode. */
  calm: boolean;
  /** No loud percussion, safe near places of worship. */
  sacredSafe: boolean;
  perc: PercPart[];
  mel: MelPart[];
}

export interface NoteEvent {
  step: number;
  degrees: number[];
  len: number;
  vel: number;
}

const TOKEN = /^(_|r|-?\d+(?:,-?\d+)*)(?:\/(\d+))?(?:@(\d*\.?\d+))?$/;

/** Parses melodic notation. Throws on a malformed token so bad data fails loudly in tests. */
export function parseNotes(src: string): { events: NoteEvent[]; totalSteps: number } {
  const events: NoteEvent[] = [];
  let step = 0;
  for (const tok of src.replace(/\|/g, ' ').split(/\s+/).filter(Boolean)) {
    const m = TOKEN.exec(tok);
    if (!m) throw new Error(`bad note token "${tok}"`);
    const len = m[2] ? Number(m[2]) : 1;
    if (m[1] !== '_' && m[1] !== 'r') {
      events.push({
        step,
        degrees: m[1]!.split(',').map(Number),
        len,
        vel: m[3] ? Number(m[3]) : 1,
      });
    }
    step += len;
  }
  return { events, totalSteps: step };
}

export const cleanPattern = (p: string): string => p.replace(/[\s|]/g, '');

export const loopSteps = (d: TrackDef): number => d.bars * STEPS_PER_BAR;

/** Loop length in seconds, integrating the tempo map when there is one. */
export function trackDurationSec(d: TrackDef): number {
  const curve = d.tempoMap ? makeTempoCurve(d.tempoMap, STEPS_PER_BAR) : () => d.bpm;
  let s = 0;
  for (let i = 0; i < loopSteps(d); i++) s += 15 / curve(i);
  return s;
}

/** Returns a list of problems (empty = valid). */
export function validateTrack(d: TrackDef): string[] {
  const out: string[] = [];
  const total = loopSteps(d);
  for (const p of d.perc) {
    const len = cleanPattern(p.pattern).length;
    if (len === 0 || total % len !== 0)
      out.push(`${d.id}: ${p.inst} pattern length ${len} does not divide ${total}`);
  }
  for (const m of d.mel) {
    try {
      const { totalSteps } = parseNotes(m.notes);
      if (totalSteps !== total)
        out.push(`${d.id}: ${m.inst} part is ${totalSteps} steps, loop is ${total}`);
    } catch (e) {
      out.push(`${d.id}: ${m.inst} ${(e as Error).message}`);
    }
  }
  const dur = trackDurationSec(d);
  if (dur < 30 || dur > 90) out.push(`${d.id}: duration ${dur.toFixed(1)}s outside 30-90s`);
  return out;
}

// ---- notation helpers ---------------------------------------------------------------------

const R = (s: string, n: number): string => Array.from({ length: n }, () => s).join(' ');
const chord = (root: number, n = 4): string =>
  Array.from({ length: n }, (_, i) => root + i * 2).join(',');

// ---- the tracks ---------------------------------------------------------------------------

// (a) Festive puja: dhak + kashor + shankha + harmonium tune in a Yaman-like mode.
const pujaA = [
  '4/2 5/2 4/4 2/4 0/4',
  '2/2 4/2 5/4 6/4 7/4',
  '7/2 6/2 5/2 4/2 2/4 4/4',
  '5/4 4/2 2/2 0/8',
].join(' | ');
const pujaA2 = pujaA.replace(/\| 5\/4 4\/2 2\/2 0\/8$/, '| 5/4 4/2 2/2 4/4 6/4');
const pujaB = [
  '7/4 9/2 7/2 6/4 5/4',
  '4/2 5/2 6/2 7/2 9/8',
  '7/2 6/2 5/2 4/2 5/4 6/4',
  '4/4 2/4 0/8',
].join(' | ');
const dhakA = 'D..k.kd.k.d.kk.k';
const dhakB = 'd.kkd.kkd.kkdkkk';

const PUJA_FESTIVE: TrackDef = {
  id: 'puja-festive',
  bengali: 'পুজোর আনন্দ',
  english: 'Puja Festive',
  bpm: 112,
  bars: 24,
  mode: 'yaman',
  rootMidi: 62,
  level: 0.85,
  calm: false,
  sacredSafe: false,
  perc: [
    { inst: 'dhak', pattern: [dhakA, dhakA, dhakA, dhakB].join(' '), gain: 0.9 },
    { inst: 'kashor', pattern: 'x...o...x...o...', gain: 0.8 },
  ],
  mel: [
    { inst: 'harmonium', notes: [pujaA, pujaA2, pujaB, pujaA, pujaB, pujaA].join(' | ') },
    { inst: 'harmonium', notes: R('-7,-3/16@0.45', 24), gain: 0.7 },
  ],
};

// (b) Dhunuchi dance: tempo accelerates 84 -> 128 bpm, holds, then eases back so the loop is seamless.
const dhA = '0/2 2/2 3/2 4/2 3/2 2/2 1/2 0/2';
const dhB = '1/2 2/2 3/2 5/2 4/4 2/4';
const dhC = '5/2 4/2 3/2 2/2 1/2 2/2 0/4';
const dhRiff = [dhA, dhB, dhA, dhC].join(' ');
const dhunuchiDhak = 'd.kkdkk.d.kkdkkk';

const DHUNUCHI: TrackDef = {
  id: 'dhunuchi',
  bengali: 'ধুনুচি নাচ',
  english: 'Dhunuchi Dance',
  bpm: 84,
  bars: 28,
  mode: 'bhupali',
  rootMidi: 60,
  tempoMap: [
    [0, 84],
    [12, 128],
    [24, 128],
    [28, 84],
  ],
  level: 0.85,
  calm: false,
  sacredSafe: false,
  perc: [
    {
      inst: 'dhak',
      pattern: [dhunuchiDhak, dhunuchiDhak, dhunuchiDhak, 'dkdkdkkkdkdkkkkk'].join(' '),
      gain: 0.9,
    },
    { inst: 'kashor', pattern: 'x.o.x.o.x.o.x.oo', gain: 0.7 },
    { inst: 'shaker', pattern: 'x.x.x.x.x.x.x.xx', gain: 0.8 },
  ],
  mel: [{ inst: 'harmonium', notes: R(dhRiff, 7) }],
};

// (c) Mahalaya dawn: conch, bells, soft drone and a slow flute. No percussion, no lyrics.
const mdX = '_/8 4/12 3/4 2/8 1/8 0/16 -1/8';
const mdY = '_/16 2/8 3/8 4/16 5/8 4/8';
const mdY2 = '_/16 2/8 1/8 0/32';

const MAHALAYA_DAWN: TrackDef = {
  id: 'mahalaya-dawn',
  bengali: 'মহালয়ার ভোর',
  english: 'Mahalaya Dawn',
  bpm: 56,
  bars: 16,
  mode: 'bhairavi',
  rootMidi: 57,
  level: 0.75,
  calm: true,
  sacredSafe: true,
  perc: [],
  mel: [
    { inst: 'tanpura', notes: R('-3/4 0/4 0/4 -7/4', 16) },
    { inst: 'ghanta', notes: R('7/1 _/31 11/1 _/31', 4), gain: 0.6, oct: 12 },
    { inst: 'pad', notes: '0,4,7/128 3,5,7/128', gain: 0.9 },
    { inst: 'bansuri', notes: [mdX, mdY, mdX, mdY2].join(' '), gain: 0.7, oct: 12 },
  ],
};

// (d) Baul by the river: ektara riff, flute, tanpura and a simple hand drum.
const brP1 = ['4/4 5/2 4/2 2/4 0/4', '2/4 4/4 5/4 4/4', '5/2 6/2 7/4 6/4 4/4', '4/4 2/4 0/8'].join(
  ' | ',
);
const brP2 = ['7/4 6/2 7/2 9/4 7/4', '6/4 4/4 2/4 4/4', '5/4 4/2 2/2 4/4 5/4', '4/2 2/2 0/12'].join(
  ' | ',
);

const BAUL_RIVER: TrackDef = {
  id: 'baul-river',
  bengali: 'বাউল নদীর সুর',
  english: 'Baul by the River',
  bpm: 96,
  bars: 24,
  mode: 'mixolydian',
  rootMidi: 55,
  level: 0.8,
  calm: false,
  sacredSafe: false,
  perc: [{ inst: 'tabla', pattern: 'd...k.n.d.d.k.n.', gain: 0.8 }],
  mel: [
    { inst: 'ektara', notes: R('-7/2 _/2 -7/2 _/2 -7/2 -3/2 -7/2 _/2', 24), oct: 12 },
    { inst: 'tanpura', notes: R('-3/4 0/4 0/4 -7/4', 24), gain: 0.6 },
    {
      inst: 'bansuri',
      notes: [brP1, brP1, brP2, brP1, brP2, brP1].join(' | '),
      gain: 0.85,
      oct: 12,
    },
  ],
};

// (d) Baul on the maidan: pentatonic, breezier, harmonium tune.
const bmQ1 = [
  '2/4 3/2 2/2 1/4 0/4',
  '1/2 2/2 3/4 4/4 3/4',
  '5/4 4/2 3/2 2/4 1/4',
  '0/4 1/2 0/2 -1/8',
].join(' | ');
const bmQ2 = ['4/4 5/4 6/4 5/4', '4/2 3/2 2/4 3/4 4/4', '5/2 4/2 3/2 2/2 1/4 2/4', '1/4 0/12'].join(
  ' | ',
);

const BAUL_MAIDAN: TrackDef = {
  id: 'baul-maidan',
  bengali: 'ময়দানের বাউল',
  english: 'Baul on the Maidan',
  bpm: 104,
  bars: 24,
  mode: 'bhupali',
  rootMidi: 50,
  level: 0.8,
  calm: false,
  sacredSafe: false,
  perc: [
    { inst: 'tabla', pattern: 'd.n.k.n.d.n.k.nn', gain: 0.75 },
    { inst: 'shaker', pattern: 'x.x.x.x.x.x.x.x.', gain: 0.5 },
  ],
  mel: [
    { inst: 'ektara', notes: R('-5/2 _/2 -5/2 _/2 -5/2 -3/2 -5/2 _/2', 24), oct: 12 },
    {
      inst: 'harmonium',
      notes: [bmQ1, bmQ2, bmQ1, bmQ2, bmQ1, bmQ2].join(' | '),
      gain: 0.6,
      oct: 12,
    },
  ],
};

// (e) Park Street jazz: swung walking bass, comping piano, brushes, a simple head.
const JAZZ_FORM = [0, 5, 1, 4, 0, 5, 1, 4, 3, 2, 1, 4, 0, 5, 1, 4];
const jazzProg = [...JAZZ_FORM, ...JAZZ_FORM];
const jazzComp = jazzProg.map((c) => `${chord(c)}/6@0.55 ${chord(c)}/4@0.4 _/6`).join(' ');
const jazzBass = jazzProg
  .map((c, i) => {
    const next = jazzProg[(i + 1) % jazzProg.length]!;
    return `${c}/4 ${c + 2}/4 ${c + 4}/4 ${next - 1}/4`;
  })
  .join(' ');
const jazzHead = [
  '4/4 _/2 5/2 4/4 2/4',
  '1/4 _/2 2/2 3/4 5/4',
  '4/4 3/2 1/2 3/8',
  '2/4 4/4 _/4 3/4',
  '4/6 2/2 4/4 5/4',
  '7/4 5/4 3/4 _/4',
  '4/2 3/2 1/4 3/4 4/4',
  '2/8 1/4 -1/4',
  '3/4 5/4 7/4 5/4',
  '6/4 4/4 2/4 4/4',
  '5/2 4/2 3/4 1/4 3/4',
  '2/4 3/4 4/8',
  '4/4 5/2 4/2 2/4 0/4',
  '1/4 2/4 3/4 5/4',
  '4/4 3/4 1/4 3/4',
  '2/4 1/4 _/8',
].join(' | ');

const PARK_STREET_JAZZ: TrackDef = {
  id: 'park-street-jazz',
  bengali: 'পার্ক স্ট্রিট জ্যাজ',
  english: 'Park Street Jazz',
  bpm: 120,
  bars: 32,
  mode: 'ionian',
  rootMidi: 53,
  swing: 0.33,
  level: 0.8,
  calm: false,
  sacredSafe: false,
  perc: [{ inst: 'brush', pattern: 'x...o.x.x...o.x.', gain: 0.9 }],
  mel: [
    { inst: 'bass', notes: jazzBass, oct: -12 },
    { inst: 'piano', notes: jazzComp, gain: 0.8 },
    { inst: 'piano', notes: `${jazzHead} | ${jazzHead}`, gain: 0.7, oct: 12 },
  ],
};

// (f) Tram soundscape: rail clatter, conductor ticks, soft bell dings, a faint pad.
const clatA = 'x.x...x.x.x...x.';
const clatC = 'x.x...x.x.x.x.x.';
const TRAM: TrackDef = {
  id: 'tram-soundscape',
  bengali: 'ট্রামের শব্দ',
  english: 'Tram Soundscape',
  bpm: 80,
  bars: 20,
  mode: 'mixolydian',
  rootMidi: 48,
  level: 0.6,
  calm: true,
  sacredSafe: false,
  perc: [
    { inst: 'clatter', pattern: [clatA, 'x.x.x...x.x...x.', clatA, clatC].join(' '), gain: 0.5 },
    { inst: 'ding', pattern: `x..x${'.'.repeat(60)}`, gain: 0.6 },
    { inst: 'tabla', pattern: 't..t......t.t...', gain: 0.4 },
  ],
  mel: [{ inst: 'pad', notes: '0,4,7/80 3,5,7/80 0,2,4/80 4,6,8/80', gain: 0.8 }],
};

// (g) Temple calm: steady soft bells over tanpura and a slow pad.
const tcA = '7/1 _/3 7/1 _/3 7/1 _/3 7/1 _/3';
const tcB = '11/1 _/15';
const TEMPLE_CALM: TrackDef = {
  id: 'temple-calm',
  bengali: 'মন্দিরের শান্তি',
  english: 'Temple Calm',
  bpm: 60,
  bars: 16,
  mode: 'bhairavi',
  rootMidi: 57,
  level: 0.7,
  calm: true,
  sacredSafe: true,
  perc: [],
  mel: [
    { inst: 'tanpura', notes: R('-3/4 0/4 0/4 -7/4', 16) },
    {
      inst: 'ghanta',
      notes: [R(tcA, 4), R(tcB, 4), R(tcA, 4), R(tcB, 4)].join(' '),
      gain: 0.55,
      oct: 12,
    },
    { inst: 'pad', notes: '0,4,7/128 3,5,7/128', gain: 0.9 },
  ],
};

// (h) Adda lo-fi: lazy tea-stall loop, soft chords, a sleepy melody, tabla and brushes.
const LOFI_FORM = [0, 3, 0, 4, 6, 3, 0, 4];
const lofiProg = [...LOFI_FORM, ...LOFI_FORM, ...LOFI_FORM];
const lofiMel = [
  '_/4 4/4 2/4 1/4',
  '0/8 _/4 2/4',
  '_/4 4/4 5/4 4/4',
  '6/6 4/6 _/4',
  '5/4 4/4 2/4 4/4',
  '3/8 2/4 1/4',
  '2/4 1/4 0/8',
  '_/16',
].join(' | ');
const ADDA_LOFI: TrackDef = {
  id: 'adda-lofi',
  bengali: 'আড্ডা লো-ফাই',
  english: 'Adda Lo-fi',
  bpm: 78,
  bars: 24,
  mode: 'dorian',
  rootMidi: 50,
  swing: 0.15,
  level: 0.8,
  calm: true,
  sacredSafe: false,
  perc: [
    { inst: 'tabla', pattern: 'd.....t.d.n...t.', gain: 0.5 },
    { inst: 'brush', pattern: '.o...x..o...x...', gain: 0.7 },
  ],
  mel: [
    {
      inst: 'piano',
      notes: lofiProg.map((c) => `${chord(c)}/10@0.5 _/2 ${chord(c)}/4@0.35`).join(' '),
      gain: 0.8,
    },
    {
      inst: 'bass',
      notes: lofiProg.map((c) => `${c}/6 _/2 ${c}/4 _/2 ${c + 4}/2`).join(' '),
      gain: 0.8,
      oct: -12,
    },
    { inst: 'piano', notes: R(lofiMel, 3), gain: 0.6, oct: 12 },
  ],
};

// (i) Night city: very quiet pads and a few distant piano notes.
const NIGHT_CITY: TrackDef = {
  id: 'night-city',
  bengali: 'শহরের রাত',
  english: 'Night City',
  bpm: 50,
  bars: 16,
  mode: 'ionian',
  rootMidi: 45,
  level: 0.6,
  calm: true,
  sacredSafe: true,
  perc: [],
  mel: [
    { inst: 'pad', notes: '0,4,9/64 5,7,9/64 3,5,7/64 4,6,8/64', oct: 12 },
    {
      inst: 'piano',
      notes: R('9/4@0.5 _/60 7/4@0.5 _/60 11/4@0.5 _/60 8/4@0.5 _/60', 1),
      gain: 0.5,
      oct: 12,
    },
  ],
};

export const TRACKS: Readonly<Record<string, TrackDef>> = Object.fromEntries(
  [
    PUJA_FESTIVE,
    DHUNUCHI,
    MAHALAYA_DAWN,
    BAUL_RIVER,
    BAUL_MAIDAN,
    PARK_STREET_JAZZ,
    TRAM,
    TEMPLE_CALM,
    ADDA_LOFI,
    NIGHT_CITY,
  ].map((t) => [t.id, t]),
);

export const TRACK_IDS: readonly string[] = Object.keys(TRACKS);

/** Light track metadata shared by the manager, radio and file overrides. */
export interface TrackInfo {
  id: string;
  bengali: string;
  english: string;
  level: number;
  calm: boolean;
  sacredSafe: boolean;
  /** Loop length in seconds (undefined for streamed files). */
  durationSec?: number;
}

export const TRACK_INFO: Readonly<Record<string, TrackInfo>> = Object.fromEntries(
  Object.values(TRACKS).map((t) => [
    t.id,
    {
      id: t.id,
      bengali: t.bengali,
      english: t.english,
      level: t.level,
      calm: t.calm,
      sacredSafe: t.sacredSafe,
      durationSec: trackDurationSec(t),
    },
  ]),
);
