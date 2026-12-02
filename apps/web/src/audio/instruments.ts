/**
 * Synthesised instruments for the music sequencer. Every function schedules a short-lived node
 * graph at an absolute audio time and lets it garbage-collect after `stop`. Peak gains are kept
 * low (<= ~0.2) because several instruments sum on one track and the music bus has a compressor.
 */

export interface SynthEnv {
  ctx: BaseAudioContext;
  out: AudioNode;
  noise: AudioBuffer;
}

export type PercInst = 'dhak' | 'kashor' | 'tabla' | 'brush' | 'shaker' | 'clatter' | 'ding';
export type MelInst =
  | 'harmonium'
  | 'bansuri'
  | 'ektara'
  | 'tanpura'
  | 'piano'
  | 'bass'
  | 'pad'
  | 'shankha'
  | 'ghanta';

export type PercFn = (env: SynthEnv, t: number, code: string, vel: number, rootHz: number) => void;
export type MelFn = (env: SynthEnv, t: number, freq: number, dur: number, vel: number) => void;

const FLOOR = 0.0001;

/** Gain node with attack/decay envelope, connected to the track output. */
function env(
  e: SynthEnv,
  t: number,
  peak: number,
  attack: number,
  hold: number,
  release: number,
): GainNode {
  const g = e.ctx.createGain();
  const p = Math.max(FLOOR * 2, peak);
  g.gain.setValueAtTime(FLOOR, t);
  g.gain.linearRampToValueAtTime(p, t + attack);
  if (hold > 0) g.gain.setValueAtTime(p, t + attack + hold);
  g.gain.exponentialRampToValueAtTime(FLOOR, t + attack + hold + release);
  g.connect(e.out);
  return g;
}

function filter(e: SynthEnv, type: BiquadFilterType, freq: number, q = 0.7): BiquadFilterNode {
  const f = e.ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

interface ToneOpts {
  type?: OscillatorType;
  peak: number;
  attack?: number;
  hold?: number;
  release: number;
  lp?: number;
  detune?: number;
  /** Frequency the note glides from (ratio of target), e.g. 1.04 for a twang. */
  glideFrom?: number;
}

/** One or more oscillators into an envelope (and optional low-pass). Returns the envelope node. */
function tone(
  e: SynthEnv,
  t: number,
  freq: number,
  o: ToneOpts,
  partials: number[] = [1],
): GainNode {
  const total = (o.attack ?? 0.005) + (o.hold ?? 0) + o.release;
  const g = env(e, t, o.peak, o.attack ?? 0.005, o.hold ?? 0, o.release);
  let dest: AudioNode = g;
  if (o.lp) {
    const lp = filter(e, 'lowpass', o.lp);
    lp.connect(g);
    dest = lp;
  }
  partials.forEach((ratio, i) => {
    const osc = e.ctx.createOscillator();
    osc.type = o.type ?? 'sine';
    const f = freq * ratio;
    if (o.glideFrom) {
      osc.frequency.setValueAtTime(f * o.glideFrom, t);
      osc.frequency.exponentialRampToValueAtTime(f, t + 0.06);
    } else {
      osc.frequency.value = f;
    }
    if (o.detune) osc.detune.value = (i % 2 ? 1 : -1) * o.detune;
    osc.connect(dest);
    osc.start(t);
    osc.stop(t + total + 0.05);
  });
  return g;
}

/** Filtered noise burst. */
function burst(
  e: SynthEnv,
  t: number,
  o: {
    type: BiquadFilterType;
    freq: number;
    q?: number;
    peak: number;
    attack?: number;
    release: number;
    freq2?: number;
  },
): void {
  const src = e.ctx.createBufferSource();
  src.buffer = e.noise;
  src.loop = true;
  const f = filter(e, o.type, o.freq, o.q ?? 1);
  const f2 = o.freq2 ? filter(e, 'lowpass', o.freq2) : null;
  const g = env(e, t, o.peak, o.attack ?? 0.002, 0, o.release);
  src.connect(f);
  if (f2) f.connect(f2).connect(g);
  else f.connect(g);
  src.start(t, (t * 7.31) % 1.5);
  src.stop(t + (o.attack ?? 0.002) + o.release + 0.03);
}

// ---- percussion ---------------------------------------------------------------------------

/** Dhak: 'd'/'D' deep thump (accent), 'k'/'K' stick crack (accent). */
export const dhak: PercFn = (e, t, code, vel) => {
  const accent = code === 'D' || code === 'K' ? 1.25 : 1;
  if (code === 'd' || code === 'D') {
    const o = e.ctx.createOscillator();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(58, t + 0.18);
    const g = env(e, t, 0.2 * vel * accent, 0.004, 0, 0.2);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.3);
  } else {
    burst(e, t, { type: 'bandpass', freq: 2400, q: 1.2, peak: 0.1 * vel * accent, release: 0.07 });
    tone(e, t, 330, { type: 'triangle', peak: 0.03 * vel, release: 0.05 });
  }
};

/** Kashor (bell-metal clash): 'x' short clash, 'o' open ring. */
export const kashor: PercFn = (e, t, code, vel) => {
  const open = code === 'o';
  tone(
    e,
    t,
    1180,
    { type: 'square', peak: 0.022 * vel, release: open ? 0.42 : 0.16, lp: 5200 },
    [1, 1.52, 2.31, 3.08],
  );
  burst(e, t, { type: 'highpass', freq: 5200, peak: 0.02 * vel, release: open ? 0.3 : 0.1 });
};

/** Tabla-like hand drums: d = bass 'dha', n = ringing 'na', t = 'tin', k = slap. */
export const tabla: PercFn = (e, t, code, vel) => {
  if (code === 'd') {
    const o = e.ctx.createOscillator();
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(82, t + 0.25);
    const g = env(e, t, 0.15 * vel, 0.006, 0, 0.3);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.4);
  } else if (code === 'n') {
    tone(e, t, 392, { type: 'sine', peak: 0.1 * vel, release: 0.35 }, [1, 2.1]);
  } else if (code === 't') {
    tone(e, t, 560, { type: 'triangle', peak: 0.06 * vel, release: 0.09 });
  } else {
    burst(e, t, { type: 'bandpass', freq: 1500, q: 2, peak: 0.07 * vel, release: 0.05 });
  }
};

/** Brush/shaker: 'x' soft stroke, 'o' accented swish. */
export const brush: PercFn = (e, t, code, vel) => {
  const acc = code === 'o';
  burst(e, t, {
    type: 'highpass',
    freq: 4500,
    freq2: 10000,
    peak: (acc ? 0.05 : 0.028) * vel,
    attack: acc ? 0.02 : 0.008,
    release: acc ? 0.16 : 0.07,
  });
};

export const shaker: PercFn = (e, t, code, vel) => {
  burst(e, t, {
    type: 'bandpass',
    freq: 6500,
    q: 0.8,
    peak: (code === 'o' ? 0.04 : 0.022) * vel,
    attack: 0.006,
    release: 0.05,
  });
};

/** Tram rail clatter: short ticks. */
export const clatter: PercFn = (e, t, _code, vel) => {
  burst(e, t, { type: 'bandpass', freq: 1700, q: 3, peak: 0.05 * vel, release: 0.03 });
  tone(e, t, 210, { type: 'triangle', peak: 0.03 * vel, release: 0.06 });
};

/** Tram bell ding (soft). */
export const ding: PercFn = (e, t, _code, vel) => {
  tone(e, t, 1760, { type: 'sine', peak: 0.05 * vel, release: 0.8 }, [1, 2.4, 3.9]);
};

// ---- melodic ------------------------------------------------------------------------------

/** Harmonium reed: two detuned saws and a soft octave square, sustained. */
export const harmonium: MelFn = (e, t, f, dur, vel) => {
  tone(
    e,
    t,
    f,
    {
      type: 'triangle', // soft, mellow: no brassy sawtooth buzz
      peak: 0.045 * vel,
      attack: 0.06,
      hold: Math.max(0, dur - 0.1),
      release: 0.18,
      lp: 1100,
      detune: 5,
    },
    [1, 1.0],
  );
  tone(e, t, f / 2, {
    type: 'sine',
    peak: 0.016 * vel,
    attack: 0.05,
    hold: Math.max(0, dur - 0.1),
    release: 0.12,
    lp: 900,
  });
};

/** Bansuri-style flute: sine + faint triangle, breath noise, delayed vibrato. */
export const bansuri: MelFn = (e, t, f, dur, vel) => {
  const g = tone(
    e,
    t,
    f,
    {
      type: 'sine',
      peak: 0.07 * vel,
      attack: 0.07,
      hold: Math.max(0, dur - 0.15),
      release: 0.18,
    },
    [1, 2],
  );
  burst(e, t, {
    type: 'bandpass',
    freq: f * 2,
    q: 2,
    peak: 0.008 * vel,
    attack: 0.06,
    release: Math.max(0.1, dur),
  });
  // Vibrato on the gain (cheap, avoids per-oscillator LFO routing).
  const lfo = e.ctx.createOscillator();
  lfo.frequency.value = 5;
  const depth = e.ctx.createGain();
  depth.gain.value = 0.012 * vel;
  lfo.connect(depth).connect(g.gain);
  lfo.start(t + 0.1);
  lfo.stop(t + dur + 0.25);
};

/** Ektara: one plucked string with a little twang. */
export const ektara: MelFn = (e, t, f, dur, vel) => {
  tone(e, t, f, {
    type: 'sawtooth',
    peak: 0.07 * vel,
    attack: 0.003,
    release: Math.min(0.9, 0.35 + dur * 0.3),
    lp: 1500,
    glideFrom: 1.035,
  });
  burst(e, t, { type: 'bandpass', freq: 2200, q: 1.5, peak: 0.012 * vel, release: 0.03 });
};

/** Tanpura string: harmonic-rich pluck with a long decay. */
export const tanpura: MelFn = (e, t, f, _dur, vel) => {
  tone(
    e,
    t,
    f,
    { type: 'sawtooth', peak: 0.035 * vel, attack: 0.01, release: 3.2, lp: 1100 },
    [1, 2.003],
  );
};

/** Soft electric-piano-like tone: sine, 2nd and 4th partials, quick bloom. */
export const piano: MelFn = (e, t, f, dur, vel) => {
  const rel = Math.min(1.6, 0.5 + dur * 0.25);
  const g = env(e, t, 0.07 * vel, 0.006, 0, rel);
  const lp = filter(e, 'lowpass', 2600 + vel * 1200);
  lp.connect(g);
  [
    [1, 1],
    [2, 0.35],
    [4, 0.08],
  ].forEach(([ratio, a], i) => {
    const o = e.ctx.createOscillator();
    o.type = i === 0 ? 'triangle' : 'sine';
    o.frequency.value = f * ratio!;
    const og = e.ctx.createGain();
    og.gain.value = a!;
    o.connect(og).connect(lp);
    o.start(t);
    o.stop(t + rel + 0.1);
  });
};

/** Upright-bass pluck. */
export const bass: MelFn = (e, t, f, dur, vel) => {
  tone(
    e,
    t,
    f,
    {
      type: 'triangle',
      peak: 0.16 * vel,
      attack: 0.012,
      release: Math.min(0.7, 0.2 + dur * 0.35),
      lp: 520,
    },
    [1, 2],
  );
};

/** Slow pad: detuned triangles, long attack and release. */
export const pad: MelFn = (e, t, f, dur, vel) => {
  tone(
    e,
    t,
    f,
    {
      type: 'triangle',
      peak: 0.022 * vel,
      attack: Math.min(2.5, dur * 0.4),
      hold: Math.max(0, dur * 0.2),
      release: Math.max(0.8, dur * 0.4),
      lp: 1000,
      detune: 6,
    },
    [1, 1.0, 2],
  );
};

/** Shankha (conch): swelling nasal tone with tremolo, soft by default. */
export const shankha: MelFn = (e, t, f, dur, vel) => {
  const g = tone(
    e,
    t,
    f,
    {
      type: 'sawtooth',
      peak: 0.06 * vel,
      attack: 0.35,
      hold: Math.max(0, dur - 1.1),
      release: 0.75,
      lp: 1250,
      detune: 5,
    },
    [1, 1.0, 2],
  );
  const lfo = e.ctx.createOscillator();
  lfo.frequency.value = 5.5;
  const depth = e.ctx.createGain();
  depth.gain.value = 0.012 * vel;
  lfo.connect(depth).connect(g.gain);
  lfo.start(t);
  lfo.stop(t + dur + 0.3);
};

/** Ghanta (temple bell): inharmonic partials with a long ring. */
export const ghanta: MelFn = (e, t, f, _dur, vel) => {
  tone(
    e,
    t,
    f,
    { type: 'sine', peak: 0.06 * vel, attack: 0.003, release: 2.2 },
    [1, 2.76, 5.4, 8.93],
  );
};

export const PERC: Readonly<Record<PercInst, PercFn>> = {
  dhak,
  kashor,
  tabla,
  brush,
  shaker,
  clatter,
  ding,
};

export const MEL: Readonly<Record<MelInst, MelFn>> = {
  harmonium,
  bansuri,
  ektara,
  tanpura,
  piano,
  bass,
  pad,
  shankha,
  ghanta,
};

/** Builds a looping noise buffer shared by every instrument. */
export function makeNoiseBuffer(ctx: BaseAudioContext, seconds = 1.5): AudioBuffer {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}
