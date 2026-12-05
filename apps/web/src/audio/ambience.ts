/** Calm, spatial ambience: levels are pure functions of the situation, nodes are a thin layer. */
import { InteriorFilter, type InteriorContext } from './interior';
import { ambienceFor } from './zones';

export interface EngineProfile {
  idleHz: number;
  hzPerMs: number;
  wave: OscillatorType;
  /** Loudness multiplier relative to the default engine. */
  gain: number;
}

export const DEFAULT_ENGINE: EngineProfile = {
  idleHz: 42,
  hzPerMs: 3.2,
  wave: 'sawtooth',
  gain: 1,
};

export interface AmbienceInput {
  zone: string;
  rain: number;
  night: number;
  driving: boolean;
  speed: number;
  throttle: number;
  calm: boolean;
  engine?: EngineProfile;
  /** User songs are playing: keep the street bed low so the music is heard. */
  songs?: boolean;
}

export interface AmbienceLevels {
  murmur: number;
  rain: number;
  crickets: number;
  river: number;
  engineHz: number;
  engineGain: number;
  engineWave: OscillatorType;
}

/** Old level of the crowd bed was 0.05..0.09; the open-street baseline is now about a quarter. */
export const MURMUR_CLEAR = 0.0225;
export const MURMUR_RAIN = 0.0125;

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

export function ambienceLevels(i: AmbienceInput): AmbienceLevels {
  const z = ambienceFor(i.zone);
  const rain = clamp01(i.rain);
  const night = clamp01(i.night);
  const calmK = (i.calm ? 0.4 : 1) * (i.songs ? 0.3 : 1); // let songs be heard
  const base = MURMUR_RAIN + (MURMUR_CLEAR - MURMUR_RAIN) * (1 - rain);
  const driveK = i.driving ? 1 - 0.5 * clamp01(i.speed / 20) : 1;
  const murmur = Math.min(0.06, base * z.murmur * (night > 0.6 ? 0.6 : 1) * calmK * driveK);

  const nightness = clamp01((night - 0.5) * 2);
  const busy = z.murmur > 1.5 ? 0.3 : 1; // no crickets in the middle of a market
  const crickets = nightness * (1 - rain) * 0.006 * (i.calm ? 0.5 : 1) * busy * (i.songs ? 0 : 1);

  const e = i.engine ?? DEFAULT_ENGINE;
  const throttle = Math.max(0, i.throttle);
  const engineHz = e.idleHz + Math.min(i.speed, 30) * e.hzPerMs + throttle * 14;
  const engineGain = i.driving
    ? (0.05 + clamp01(i.speed / 30) * 0.07 + throttle * 0.04) * 0.6 * e.gain * (i.calm ? 0.7 : 1)
    : 0;

  return {
    murmur,
    rain: rain * 0.14 * (i.calm ? 0.6 : 1),
    crickets,
    river: 0.035 * z.river * (1 - rain * 0.3) * (i.calm ? 0.8 : 1),
    engineHz,
    engineGain,
    engineWave: e.wave,
  };
}

/** Pinkish noise, as used by the original soundscape. */
export function makeAmbienceNoise(ctx: BaseAudioContext): AudioBuffer {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2), ctx.sampleRate);
  const d = buf.getChannelData(0);
  let b = 0;
  for (let i = 0; i < d.length; i++) {
    b = 0.97 * b + 0.03 * (Math.random() * 2 - 1);
    d[i] = (Math.random() * 2 - 1) * 0.5 + b * 4;
  }
  return buf;
}

type LoopName = 'rain' | 'murmur';

/** Always-running ambience nodes (noise beds, crickets, river, engine) feeding the ambience bus. */
export class AmbienceLayer {
  private readonly rain: GainNode;
  private readonly murmur: GainNode;
  private readonly crickets: GainNode;
  private readonly river: GainNode;
  private readonly engineOsc: OscillatorNode;
  private readonly engineGain: GainNode;
  private engineWave: OscillatorType = 'sawtooth';
  private readonly heads = new Map<LoopName, BiquadFilterNode>();
  private readonly sources = new Map<LoopName, AudioBufferSourceNode>();
  /** FL05: muffles the city (not the engine) inside cabins and tunnels. */
  private readonly interior: InteriorFilter;

  constructor(
    private readonly ctx: BaseAudioContext,
    bus: AudioNode,
    noise: AudioBuffer,
  ) {
    const f = (type: BiquadFilterType, freq: number, q = 0.7) => {
      const n = ctx.createBiquadFilter();
      n.type = type;
      n.frequency.value = freq;
      n.Q.value = q;
      return n;
    };
    this.interior = new InteriorFilter(ctx, bus);
    const g = (muffled = true) => {
      const n = ctx.createGain();
      n.gain.value = 0;
      n.connect(muffled ? this.interior.input : bus);
      return n;
    };
    this.rain = g();
    this.murmur = g();
    this.crickets = g();
    this.river = g();
    this.engineGain = g(false);

    const rainHead = f('highpass', 1200);
    rainHead.connect(f('lowpass', 7000)).connect(this.rain);
    this.heads.set('rain', rainHead);
    const murmurHead = f('bandpass', 520, 0.5);
    murmurHead.connect(this.murmur);
    this.heads.set('murmur', murmurHead);
    this.setLoop('rain', noise);
    this.setLoop('murmur', noise);

    // River: low rushing noise with a slow swell.
    const rs = ctx.createBufferSource();
    rs.buffer = noise;
    rs.loop = true;
    const swell = ctx.createGain();
    swell.gain.value = 0.75;
    const swellLfo = ctx.createOscillator();
    swellLfo.frequency.value = 0.11;
    const swellDepth = ctx.createGain();
    swellDepth.gain.value = 0.25;
    swellLfo.connect(swellDepth).connect(swell.gain);
    rs.connect(f('lowpass', 420)).connect(swell).connect(this.river);
    rs.start();
    swellLfo.start();

    // Crickets: a high tone chopped by a fast LFO.
    const cr = ctx.createOscillator();
    cr.frequency.value = 4300;
    const chop = ctx.createGain();
    chop.gain.value = 0;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 14;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.5;
    lfo.connect(lfoGain).connect(chop.gain);
    cr.connect(chop).connect(this.crickets);
    cr.start();
    lfo.start();

    // Engine: low tone through a low-pass.
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = this.engineWave;
    this.engineOsc.frequency.value = DEFAULT_ENGINE.idleHz;
    this.engineOsc.connect(f('lowpass', 320)).connect(this.engineGain);
    this.engineOsc.start();
  }

  /** Swaps a noise bed for a decoded sample (assets/audio/rain.ogg, crowd.ogg). */
  setLoop(name: LoopName, buffer: AudioBuffer): void {
    const head = this.heads.get(name);
    if (!head) return;
    try {
      this.sources.get(name)?.stop();
    } catch {
      /* not started */
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.connect(head);
    src.start();
    this.sources.set(name, src);
  }

  /** Eases the city sounds towards the muffling of an interior (cabin, metro tunnel). */
  setInterior(c: InteriorContext, speed = 0): void {
    this.interior.apply(c, speed);
  }

  apply(l: AmbienceLevels): void {
    const t = this.ctx.currentTime;
    this.rain.gain.setTargetAtTime(l.rain, t, 0.8);
    this.murmur.gain.setTargetAtTime(l.murmur, t, 1.2);
    this.crickets.gain.setTargetAtTime(l.crickets, t, 1.5);
    this.river.gain.setTargetAtTime(l.river, t, 1.5);
    this.engineOsc.frequency.setTargetAtTime(l.engineHz, t, 0.1);
    this.engineGain.gain.setTargetAtTime(l.engineGain, t, 0.12);
    if (l.engineWave !== this.engineWave) {
      this.engineWave = l.engineWave;
      this.engineOsc.type = l.engineWave;
    }
  }

  /** Current target gains (for tests). */
  get gains(): { rain: number; murmur: number; crickets: number; river: number; engine: number } {
    return {
      rain: this.rain.gain.value,
      murmur: this.murmur.gain.value,
      crickets: this.crickets.gain.value,
      river: this.river.gain.value,
      engine: this.engineGain.gain.value,
    };
  }
}
