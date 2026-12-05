import { planSyllables, playMurmur, speakNative, voiceFor, voiceGain } from './voice';
import { interiorContext } from './interior';
import { AmbienceLayer, ambienceLevels, makeAmbienceNoise, type EngineProfile } from './ambience';
import { ghanta, makeNoiseBuffer, piano, shankha, type SynthEnv } from './instruments';
import { MusicLibrary, fetchManifest } from './manifest';
import { AudioMixer, type BusName, type StorageLike } from './mixer';
import { CompositeBackend, FileBackend, SynthBackend } from './musicBackend';
import { MusicManager } from './musicManager';
import { Radio, type Label } from './radio';
import { labelFor, userTrackIds } from './radioPicker';
import { TRACK_INFO } from './tracks';
import { isSacredZone } from './zones';
import { playLightReturn, playThunder } from './weatherSounds';
import { playBusk, type BuskKind } from './busk';

export interface AudioState {
  listener: { x: number; z: number };
  rain: number;
  night: number;
  driving: boolean;
  speed: number; // m/s
  throttle: number;
  puja: { x: number; z: number };
  /** Louder festive music during the Durga Puja night mission. */
  pujaBoost?: number;
  /** Landmark id or special zone ('park-street', 'maidan', 'river', 'puja', 'mahalaya', 'tram', 'metro', 'general'). */
  zone?: string;
  /** Hour of day 0..24. */
  hour?: number;
  season?: string;
  /** 'puja' | 'mahalaya' | undefined. */
  festival?: string;
  /** Vehicle id while inside one (radio plays), null/undefined on foot. */
  vehicle?: string | null;
  /** Place of worship: no loud percussion, horns muted. */
  sacred?: boolean;
  /** Calm mode for this frame (OR-ed with setCalm). */
  calm?: boolean;
  /** Per-vehicle engine voice. */
  engine?: EngineProfile;
  /** Inside the metro train/tunnel (FL05 muffling and reverb). */
  metro?: boolean;
}

/** Sample names that may be dropped into assets/audio/<name>.ogg to replace the procedural sound. */
export type SampleName = 'horn' | 'tram-bell' | 'rain' | 'crowd';

export type StingerName = 'shankha' | 'bell' | 'uluDhwani' | 'success' | 'fail';

export interface AudioEngineOptions {
  storage?: StorageLike | null;
  /** Set false to skip fetching the drop-in music manifest. */
  loadManifest?: boolean;
  manifestUrl?: string;
}

/**
 * Soundscape: calm spatial ambience, synthesised festive/folk music with crossfades, a car radio,
 * horns, tram bell, siren, stingers and engine, all routed through a four-bus mixer. Real files in
 * /audio override the one-shots (and the rain/crowd beds); /audio/music holds drop-in music.
 * The AudioContext only starts after the first user gesture (browser autoplay rules).
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  readonly mixer: AudioMixer;
  readonly radio = new Radio();
  private music: MusicManager | null = null;
  private ambience: AmbienceLayer | null = null;
  private noise: AudioBuffer | null = null;
  private library: MusicLibrary | null = null;
  private readonly samples = new Map<SampleName, AudioBuffer>();
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private calm = false;
  private sacred = false;
  /** FL06: called when an important sound plays (captions); distance in metres (0 = at the player). */
  onSound: ((name: string, distance: number) => void) | null = null;

  constructor(
    private readonly baseUrl = '/audio',
    opts: AudioEngineOptions = {},
  ) {
    this.mixer = new AudioMixer(opts.storage);
    const unlock = () => this.unlock();
    for (const ev of ['pointerdown', 'keydown'])
      window.addEventListener(ev, unlock, { once: false });
    if (opts.loadManifest !== false) {
      void fetchManifest(opts.manifestUrl ?? `${baseUrl}/music/manifest.json`).then((m) => {
        if (m.entries.length) {
          this.library = new MusicLibrary(m.entries);
          this.music?.setLibrary(this.library);
          this.radio.setUserTracks(userTrackIds(m.entries, (id) => id in TRACK_INFO));
        }
      });
    }
  }

  get muted(): boolean {
    return this.mixer.muted;
  }
  set muted(m: boolean) {
    this.mixer.setMuted(m);
  }

  /** Creates the AudioContext on first call (needs a user gesture). */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;
    this.mixer.attach(ctx);
    this.noise = makeNoiseBuffer(ctx);
    this.ambience = new AmbienceLayer(ctx, this.mixer.bus('ambience'), makeAmbienceNoise(ctx));
    const synth = new SynthBackend(ctx, this.mixer.bus('music'));
    const files = new FileBackend(ctx, this.mixer.bus('music'), () => this.library);
    this.music = new MusicManager(new CompositeBackend(synth, files), { radio: this.radio });
    this.music.setLibrary(this.library);
    for (const n of ['horn', 'tram-bell', 'rain', 'crowd'] as SampleName[]) void this.tryLoad(n);
  }

  toggleMute(): boolean {
    return this.mixer.toggleMute();
  }

  setBusVolume(bus: BusName, v: number): void {
    this.mixer.setBusVolume(bus, v);
  }

  getBusVolume(bus: BusName): number {
    return this.mixer.getBusVolume(bus);
  }

  /** Calm mode: quieter ambience and music, no sudden stingers. */
  setCalm(on: boolean): void {
    this.calm = on;
  }

  /** Radio on/off (it only sounds while the player is in a vehicle). */
  setRadio(on: boolean): void {
    this.radio.setOn(on);
  }

  /** Switches the radio on if off, else tunes to the next station. Returns the station name. */
  nextStation(): Label {
    const s = this.radio.next();
    return { bengali: s.bengali, english: s.english };
  }

  /** Names of a track id (synthesised or the user's own file), for the radio picker. */
  trackLabel(id: string): Label | null {
    return labelFor(id, TRACK_INFO[id], this.library);
  }

  /** What is playing, for the HUD; null when silent. */
  currentTrackLabel(): Label | null {
    return this.music?.label() ?? null;
  }

  /** Context, effects bus and noise for small synthesised one-shots (feel/feelHub.ts); null before unlock. */
  feelEnv(): {
    ctx: AudioContext;
    out: AudioNode;
    noise: AudioBuffer;
    calm: boolean;
    sacred: boolean;
  } | null {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.noise || this.mixer.muted) return null;
    return {
      ctx,
      out: this.mixer.bus('effects'),
      noise: this.noise,
      calm: this.calm,
      sacred: this.sacred,
    };
  }

  /** Per-frame: ambience levels and music selection. */
  update(s: AudioState): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.ambience || !this.music) return;
    const zone =
      s.zone ??
      (Math.hypot(s.listener.x - s.puja.x, s.listener.z - s.puja.z) < 50 ? 'puja' : 'general');
    this.sacred = s.sacred ?? isSacredZone(zone);
    const calm = this.calm || s.calm === true;
    const inVehicle = s.vehicle !== undefined ? s.vehicle !== null : s.driving;
    this.ambience.setInterior(
      interiorContext({ vehicle: s.vehicle ?? (s.driving ? 'car' : null), zone, metro: s.metro }),
      s.speed,
    );
    this.ambience.apply(
      ambienceLevels({
        zone,
        rain: s.rain,
        night: s.night,
        driving: s.driving,
        speed: s.speed,
        throttle: s.throttle,
        calm,
        engine: s.engine,
        songs: (this.library?.size ?? 0) > 0,
      }),
    );
    this.music.update(
      {
        zone,
        hour: s.hour ?? (s.night > 0.5 ? 23 : 12),
        night: s.night,
        season: s.season,
        festival: s.festival,
        sacred: this.sacred,
        calm,
        inVehicle,
        pujaBoost: s.pujaBoost,
      },
      ctx.currentTime,
    );
  }

  /**
   * Car or bus horn. Silent in places of worship, softer in calm mode. `style` is the horn
   * language: a short polite tap, two quick taps, or a long angry blast (default).
   */
  horn(kind: 'car' | 'bus' = 'car', style: 'tap' | 'long' | 'double' = 'long'): void {
    if (this.sacred) return;
    this.onSound?.('horn', 0);
    if (style === 'long' && this.playSample('horn')) return;
    const ctx = this.ctx;
    if (!ctx) return;
    const pitch = style === 'tap' ? 1.12 : style === 'double' ? 1.02 : 0.94;
    const base = (kind === 'bus' ? 210 : 390 + Math.random() * 30) * pitch;
    const len = style === 'long' ? 0.8 : style === 'double' ? 0.12 : 0.15;
    const peak = (style === 'tap' ? 0.2 : 0.32) * (this.calm ? 0.6 : 1);
    const interval = style === 'double' ? [0, 0.17] : [0];
    const fifth = style === 'long' ? 1.19 : 1.26;
    for (const off of interval) {
      const t = ctx.currentTime + off;
      const g = this.envelope(t, 0.012, len * 0.8, peak);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = style === 'long' ? 2200 : 1800;
      lp.connect(g);
      for (const f of [base, base * fifth]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f;
        o.connect(lp);
        o.start(t);
        o.stop(t + len + 0.05);
      }
    }
  }

  /** Rolling thunder (already delayed by distance); softer in calm mode, capped at sacred places. */
  thunder(gain: number, distance: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.noise) return;
    const k = (this.calm ? 0.6 : 1) * (this.sacred ? 0.5 : 1);
    this.onSound?.('thunder', distance);
    const env: SynthEnv = { ctx, out: this.mixer.bus('effects'), noise: this.noise };
    playThunder(env, ctx.currentTime + 0.02, Math.min(gain * k, this.sacred ? 0.5 : 1), distance);
  }

  /** Soft mains hum when street lights come back after a power cut. */
  lightReturn(): void {
    const ctx = this.ctx;
    if (!ctx || !this.noise) return;
    const env: SynthEnv = { ctx, out: this.mixer.bus('effects'), noise: this.noise };
    playLightReturn(env, ctx.currentTime + 0.02, (this.calm ? 0.5 : 1) * (this.sacred ? 0.5 : 1));
  }

  /** A street performer's phrase heard from `distance` metres (silent past 20 m). */
  busk(kind: BuskKind, distance: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.noise || !(distance < 20)) return;
    const gain = (1 - distance / 20) ** 1.5 * (this.calm ? 0.6 : 1) * (this.sacred ? 0.4 : 1);
    const env: SynthEnv = { ctx, out: this.mixer.bus('effects'), noise: this.noise };
    playBusk(env, ctx.currentTime + 0.03, kind, gain);
  }

  /** Two-ping tram bell. */
  bell(): void {
    this.onSound?.('tram-bell', 0);
    if (this.playSample('tram-bell')) return;
    const ctx = this.ctx;
    if (!ctx) return;
    for (const dt of [0, 0.28]) {
      const t = ctx.currentTime + dt;
      const g = this.envelope(t, 0.005, 0.7, 0.35 * (this.calm ? 0.6 : 1));
      for (const [f, a] of [
        [1320, 1],
        [2640, 0.35],
        [3960, 0.15],
      ] as const) {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = f;
        const og = ctx.createGain();
        og.gain.value = a;
        o.connect(og).connect(g);
        o.start(t);
        o.stop(t + 0.8);
      }
    }
  }

  /** Police siren wail; volume 0 silences it. Created lazily on first use. */
  siren(volume: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (!this.sirenGain) {
      this.sirenOsc = ctx.createOscillator();
      this.sirenOsc.type = 'triangle';
      this.sirenGain = ctx.createGain();
      this.sirenGain.gain.value = 0;
      this.sirenOsc.connect(this.sirenGain).connect(this.mixer.bus('effects'));
      this.sirenOsc.start();
    }
    const t = ctx.currentTime;
    if (volume > 0.25) this.onSound?.('siren', 0);
    // Two-tone wail, switching every 0.6 s.
    this.sirenOsc!.frequency.setTargetAtTime(Math.floor(t / 0.6) % 2 ? 960 : 720, t, 0.04);
    const peak = this.calm ? 0.07 : 0.12;
    this.sirenGain.gain.setTargetAtTime(Math.min(peak, volume * peak), t, 0.1);
  }

  private voiceBusyUntil = 0;

  /** Speaks a dialogue line (native Bengali voice if installed, else a murmur), by distance. */
  speak(
    line: {
      id: string;
      bengaliScript: string;
      romanised: string;
      hindiScript?: string;
      hindiRomanised?: string;
      speaker?: string;
    },
    distance: number,
    lang: 'bn' | 'hi' = 'bn',
  ): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.mixer.muted) return;
    const vol = voiceGain(distance) * (this.sacred ? 0.4 : 1);
    if (vol <= 0.02) return;
    if (ctx.currentTime < this.voiceBusyUntil && distance > 6) return; // don't talk over a close voice
    const profile = voiceFor(line.speaker, line.id);
    const hindi = lang === 'hi' && !!line.hindiScript && !!line.hindiRomanised;
    const script = hindi ? line.hindiScript! : line.bengaliScript;
    if (speakNative(script, profile, vol, hindi ? 'hi' : 'bn')) {
      this.voiceBusyUntil = ctx.currentTime + 3.5;
      return;
    }
    const plan = planSyllables(hindi ? line.hindiRomanised! : line.romanised, profile);
    const len = playMurmur(ctx, this.mixer.bus('voice'), plan, profile, vol);
    this.voiceBusyUntil = ctx.currentTime + len;
  }

  /** Short UI/game blip (mission events). */
  chime(up = true): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const g = this.envelope(t, 0.01, 0.4, 0.25 * (this.calm ? 0.5 : 1));
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(up ? 523 : 392, t);
    o.frequency.setValueAtTime(up ? 784 : 262, t + 0.12);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.45);
  }

  /** Short musical event. Disabled in calm mode; half as loud in places of worship. */
  stinger(name: StingerName): void {
    const ctx = this.ctx;
    if (!ctx || !this.noise || this.calm) return;
    const t = ctx.currentTime + 0.02;
    const k = this.sacred ? 0.5 : 1;
    const env: SynthEnv = { ctx, out: this.mixer.bus('effects'), noise: this.noise };
    if (name === 'shankha') this.onSound?.('conch', 0);
    else if (name === 'bell') this.onSound?.('temple-bell', 0);
    else if (name === 'uluDhwani') this.onSound?.('ulu', 0);
    switch (name) {
      case 'shankha':
        shankha(env, t, 330, 2.4, 1.3 * k);
        break;
      case 'bell':
        ghanta(env, t, 880, 1, 1.6 * k);
        ghanta(env, t + 0.45, 1175, 1, 1.2 * k);
        break;
      case 'uluDhwani':
        this.ulu(t, k);
        break;
      case 'success':
        [523, 659, 784, 1047].forEach((f, i) => piano(env, t + i * 0.09, f, 0.3, 1.1 * k));
        break;
      case 'fail':
        [392, 330, 262].forEach((f, i) => piano(env, t + i * 0.16, f, 0.4, 0.9 * k));
        break;
    }
  }

  // ---- internals -------------------------------------------------------------------------

  /** Ulu-dhwani: a high, warbling vocal-like trill in two swells. */
  private ulu(t: number, k: number): void {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    for (const [a, b] of [
      [0, 0.7],
      [0.8, 1.6],
    ] as const) {
      g.gain.linearRampToValueAtTime(0.0001, t + a);
      g.gain.linearRampToValueAtTime(0.06 * k, t + a + 0.15);
      g.gain.linearRampToValueAtTime(0.0001, t + b);
    }
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2400;
    g.connect(lp).connect(this.mixer.bus('effects'));
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(820, t);
    o.frequency.linearRampToValueAtTime(940, t + 1.6);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 9;
    const depth = ctx.createGain();
    depth.gain.value = 55;
    lfo.connect(depth).connect(o.frequency);
    o.connect(g);
    o.start(t);
    lfo.start(t);
    o.stop(t + 1.7);
    lfo.stop(t + 1.7);
  }

  private envelope(t: number, attack: number, release: number, peak: number): GainNode {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + release);
    g.connect(this.mixer.bus('effects'));
    return g;
  }

  /** Looks for assets/audio/<name>.ogg (Vite answers unknown URLs with HTML, so check type). */
  private async tryLoad(name: SampleName): Promise<void> {
    try {
      const res = await fetch(`${this.baseUrl}/${name}.ogg`);
      const type = res.headers.get('content-type') ?? '';
      if (!res.ok || type.includes('text/html')) return;
      const buf = await this.ctx!.decodeAudioData(await res.arrayBuffer());
      this.samples.set(name, buf);
      if (name === 'rain') this.ambience?.setLoop('rain', buf);
      if (name === 'crowd') this.ambience?.setLoop('murmur', buf);
    } catch {
      /* keep the procedural sound */
    }
  }

  private playSample(name: SampleName): boolean {
    const buf = this.samples.get(name);
    if (!buf || !this.ctx) return false;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.mixer.bus('effects'));
    src.start();
    return true;
  }
}
