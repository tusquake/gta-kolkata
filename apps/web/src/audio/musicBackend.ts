/** Web Audio backends for the MusicManager: synthesised tracks, user files, and a combiner. */
import { makeNoiseBuffer } from './instruments';
import type { MusicLibrary } from './manifest';
import type { MusicBackend, StartOptions, TrackHandle } from './musicManager';
import { SynthTrack } from './trackPlayer';
import { TRACKS } from './tracks';

const TICK_MS = 50;

/** Gain node with an optional "car radio" band-limit in front of the bus. */
function makeChain(
  ctx: BaseAudioContext,
  bus: AudioNode,
  radio: boolean,
  initial: number,
  fadeIn: number,
) {
  const gain = ctx.createGain();
  const t = ctx.currentTime;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(Math.max(0.0001, initial), t + Math.max(0.05, fadeIn));
  if (radio) {
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 280;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 4200;
    gain.connect(hp).connect(lp).connect(bus);
  } else {
    gain.connect(bus);
  }
  return gain;
}

function rampTo(ctx: BaseAudioContext, g: GainNode, v: number, seconds: number): void {
  const t = ctx.currentTime;
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(g.gain.value, t);
  g.gain.linearRampToValueAtTime(Math.max(0, v), t + Math.max(0.02, seconds));
}

export class SynthBackend implements MusicBackend {
  private noise: AudioBuffer | null = null;

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly bus: AudioNode,
  ) {}

  start(id: string, o: StartOptions): TrackHandle | null {
    const def = TRACKS[id];
    if (!def) return null;
    const ctx = this.ctx;
    this.noise ??= makeNoiseBuffer(ctx);
    const gain = makeChain(ctx, this.bus, o.radio, o.volume, o.fadeIn);
    const track = new SynthTrack(def, { ctx, out: gain, noise: this.noise }, ctx);
    track.start();
    track.tick();
    const timer = setInterval(() => track.tick(), TICK_MS);
    return {
      fadeTo: (v, s) => rampTo(ctx, gain, v, s),
      stop: (s) => {
        track.stop(); // no new notes; ringing tails fade with the gain
        rampTo(ctx, gain, 0, s);
        clearInterval(timer);
        setTimeout(() => gain.disconnect(), s * 1000 + 800);
      },
    };
  }
}

export interface FileHandle extends TrackHandle {
  failed: boolean;
}

export class FileBackend {
  private readonly decoded = new Map<string, Promise<AudioBuffer>>();

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly bus: AudioNode,
    private readonly library: () => MusicLibrary | null,
    private readonly baseUrl = '/audio/music',
  ) {}

  has(id: string): boolean {
    return !!this.library()?.entryFor(id);
  }

  start(id: string, o: StartOptions, onFail: () => void): TrackHandle | null {
    const entry = this.library()?.entryFor(id);
    if (!entry) return null;
    const ctx = this.ctx;
    const url = `${this.baseUrl}/${encodeURIComponent(entry.file)}`;
    const gain = makeChain(ctx, this.bus, o.radio, o.volume, o.fadeIn);
    let dead = false;
    let cleanup = (): void => {};
    const fail = (): void => {
      if (dead) return;
      dead = true;
      cleanup();
      gain.disconnect();
      onFail();
    };

    if (entry.mode === 'decode') {
      let src: AudioBufferSourceNode | null = null;
      this.decode(url)
        .then((buf) => {
          if (dead) return;
          src = ctx.createBufferSource();
          src.buffer = buf;
          src.loop = entry.loop;
          src.connect(gain);
          src.start();
        })
        .catch(fail);
      cleanup = () => {
        try {
          src?.stop();
        } catch {
          /* already stopped */
        }
      };
    } else {
      const el = new Audio(url);
      el.loop = entry.loop;
      el.preload = 'auto';
      const node = (ctx as AudioContext).createMediaElementSource(el);
      node.connect(gain);
      el.addEventListener('error', fail);
      void el.play().catch(fail);
      cleanup = () => {
        el.pause();
        el.removeAttribute('src');
        el.load();
        node.disconnect();
      };
    }
    return {
      fadeTo: (v, s) => rampTo(ctx, gain, v, s),
      stop: (s) => {
        if (dead) return;
        rampTo(ctx, gain, 0, s);
        setTimeout(
          () => {
            dead = true;
            cleanup();
            gain.disconnect();
          },
          s * 1000 + 200,
        );
      },
    };
  }

  private decode(url: string): Promise<AudioBuffer> {
    let p = this.decoded.get(url);
    if (!p) {
      p = fetch(url).then(async (res) => {
        const type = res.headers.get('content-type') ?? '';
        if (!res.ok || type.includes('html')) throw new Error('not audio');
        return this.ctx.decodeAudioData(await res.arrayBuffer());
      });
      p.catch(() => this.decoded.delete(url));
      this.decoded.set(url, p);
    }
    return p;
  }
}

/** Plays a user file when the manifest overrides the track, else the synthesised version. */
export class CompositeBackend implements MusicBackend {
  constructor(
    private readonly synth: SynthBackend,
    private readonly files: FileBackend | null,
  ) {}

  start(id: string, o: StartOptions): TrackHandle | null {
    if (!this.files?.has(id)) return this.synth.start(id, o);
    let inner: TrackHandle | null = null;
    let lastVolume = o.volume;
    let stopped = false;
    // If the file cannot be loaded, fall back to the built-in version of the same track id.
    const fallback = (): void => {
      if (stopped) return;
      inner = this.synth.start(id, { ...o, volume: lastVolume, fadeIn: 1 });
    };
    inner = this.files.start(id, o, fallback);
    if (!inner) {
      fallback();
      if (!inner) return null;
    }
    return {
      fadeTo: (v, s) => {
        lastVolume = v;
        inner?.fadeTo(v, s);
      },
      stop: (s) => {
        stopped = true;
        inner?.stop(s);
      },
    };
  }
}
