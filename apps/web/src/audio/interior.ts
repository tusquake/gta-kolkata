/**
 * FL05: interior muffling. Inside a closed cabin or the Metro tunnel the city (ambience bus, not
 * the engine and not the radio) is low-passed, with a slight reverb in tunnels. The target
 * function is pure; InteriorFilter owns the Web Audio nodes and eases between targets.
 */
export type InteriorContext = 'open' | 'cabin' | 'tunnel';

export interface InteriorTarget {
  /** Low-pass cutoff in Hz (20000 = effectively open). */
  cutoff: number;
  /** Reverb send level 0..1. */
  reverb: number;
}

export const OPEN_CUTOFF = 20000;

/** Vehicles with no roof or glass: you still hear the street. */
const OPEN_VEHICLES = new Set([
  'bike',
  'scooter',
  'bicycle',
  'cycle-rickshaw',
  'cycle-van',
  'rickshaw',
  'toto',
  'victoria',
  'nouka',
  'auto',
]);

/** Which acoustic context the listener is in. */
export function interiorContext(i: {
  vehicle?: string | null;
  zone?: string;
  metro?: boolean;
  tram?: boolean;
}): InteriorContext {
  if (i.metro || i.zone === 'metro') return 'tunnel';
  if (i.tram || i.zone === 'tram') return 'cabin';
  if (i.vehicle && !OPEN_VEHICLES.has(i.vehicle)) return 'cabin';
  return 'open';
}

/** Target filter for a context; windows rattle a little less when the vehicle is crawling. */
export function interiorTarget(ctx: InteriorContext, speed = 0): InteriorTarget {
  switch (ctx) {
    case 'cabin':
      return { cutoff: 1500 + Math.min(1, speed / 25) * 700, reverb: 0 };
    case 'tunnel':
      return { cutoff: 1200, reverb: 0.35 };
    default:
      return { cutoff: OPEN_CUTOFF, reverb: 0 };
  }
}

/** Synthetic tunnel impulse response: decaying noise, about 1.4 s. */
export function makeImpulse(ctx: BaseAudioContext, seconds = 1.4): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let seed = 12345 + c * 777;
    for (let i = 0; i < len; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const n = seed / 2147483648 - 1;
      d[i] = n * Math.pow(1 - i / len, 2.6);
    }
  }
  return buf;
}

/**
 * input -> lowpass -> out, plus lowpass -> convolver -> reverb gain -> out. Nodes are created once;
 * `apply` only schedules smooth parameter changes (no per-frame allocation).
 */
export class InteriorFilter {
  readonly input: BiquadFilterNode;
  private readonly wet: GainNode;
  private last: InteriorContext = 'open';

  constructor(
    private readonly ctx: BaseAudioContext,
    out: AudioNode,
  ) {
    this.input = ctx.createBiquadFilter();
    this.input.type = 'lowpass';
    this.input.frequency.value = OPEN_CUTOFF;
    this.input.Q.value = 0.5;
    this.input.connect(out);
    this.wet = ctx.createGain();
    this.wet.gain.value = 0;
    // Reverb is optional (test doubles and very old browsers may lack a ConvolverNode).
    if (typeof ctx.createConvolver === 'function') {
      const conv = ctx.createConvolver();
      conv.buffer = makeImpulse(ctx);
      this.input.connect(conv).connect(this.wet).connect(out);
    }
  }

  get context(): InteriorContext {
    return this.last;
  }

  apply(ctx: InteriorContext, speed = 0): void {
    const t = this.ctx.currentTime;
    const target = interiorTarget(ctx, speed);
    this.last = ctx;
    // Time constants: closing a door muffles in ~0.25 s, opening it again a touch slower.
    const tc = ctx === 'open' ? 0.35 : 0.2;
    this.input.frequency.setTargetAtTime(target.cutoff, t, tc);
    this.wet.gain.setTargetAtTime(target.reverb, t, 0.5);
  }
}
