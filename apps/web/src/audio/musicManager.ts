/**
 * Location/time/festival-aware music with crossfades. The decision logic (`selectTrack`) is pure;
 * the manager is a small state machine over an abstract backend, so it runs without Web Audio.
 */
import type { MusicLibrary } from './manifest';
import type { Label, Radio } from './radio';
import { TRACK_INFO, type TrackInfo } from './tracks';
import { NIGHT_KEEP_ZONES, PUJA_AFFINE_ZONES, ZONE_PLAYLISTS } from './zones';

export interface MusicInput {
  zone: string;
  /** Hour of day 0..24. */
  hour: number;
  /** 0 day .. 1 night (from the world clock). */
  night: number;
  season?: string;
  festival?: string;
  sacred: boolean;
  calm: boolean;
  inVehicle: boolean;
  /** >1 during the Durga Puja night mission: festive tracks get louder. */
  pujaBoost?: number;
}

export interface TrackHandle {
  /** Ramp the track gain to `volume` over `seconds`. */
  fadeTo(volume: number, seconds: number): void;
  /** Fade out over `seconds` and release resources. */
  stop(seconds: number): void;
}

export interface StartOptions {
  volume: number;
  fadeIn: number;
  /** Play through the car-radio filter. */
  radio: boolean;
}

export interface MusicBackend {
  start(id: string, opts: StartOptions): TrackHandle | null;
}

export type MusicState = 'idle' | 'playing' | 'crossfading';

export const isNight = (i: Pick<MusicInput, 'hour' | 'night'>): boolean =>
  i.night > 0.6 || i.hour >= 22 || i.hour < 5;

const unique = (a: readonly string[]): string[] => [...new Set(a)];

export interface SelectContext {
  radio: Radio;
  library: MusicLibrary | null;
  info: (id: string) => TrackInfo | undefined;
  rotation: number;
}

/** True when the radio is what should be heard right now. */
export function radioActive(i: MusicInput, radio: Radio): boolean {
  return i.inVehicle && !i.sacred && radio.on;
}

/** Picks the track id for a situation, or null for silence. */
export function selectTrack(i: MusicInput, c: SelectContext): string | null {
  const allowed = (id: string): boolean => {
    const t = c.info(id);
    if (!t) return false;
    if (i.sacred && !t.sacredSafe) return false;
    if (i.calm && !t.calm) return false;
    return true;
  };
  const pick = (list: readonly string[]): string | null =>
    list.length ? (list[c.rotation % list.length] ?? null) : null;

  if (radioActive(i, c.radio)) {
    const tracks = c.radio.station.tracks.filter((id) => c.info(id));
    if (tracks.length === 0) return null; // Silence station
    const calmOnes = tracks.filter(allowed);
    return pick(calmOnes.length ? calmOnes : tracks);
  }

  const night = isNight(i);
  const user = c.library?.zoneTracks(i.zone) ?? [];
  let list = [...(ZONE_PLAYLISTS[i.zone] ?? ZONE_PLAYLISTS.general ?? [])];
  let festive = false;
  if (i.festival === 'mahalaya' && (i.zone === 'mahalaya' || (i.hour >= 3 && i.hour < 9))) {
    list = ['mahalaya-dawn', ...list];
    festive = true;
  }
  if (i.festival === 'puja' && PUJA_AFFINE_ZONES.has(i.zone)) {
    list = ['puja-festive', ...(night ? ['dhunuchi'] : []), ...list];
    festive = true;
  }
  if (night && !festive && !NIGHT_KEEP_ZONES.has(i.zone)) {
    list = ['night-city', ...list.filter((id) => c.info(id)?.calm)];
  }
  if (!night && i.season === 'monsoon' && list.includes('adda-lofi')) list = ['adda-lofi', ...list];
  if (!night && i.season === 'autumn' && i.zone === 'general') list = ['baul-maidan', ...list];

  // Songs the user dropped in assets/audio/music/ replace the synthesised mix entirely.
  const songs = unique([...user, ...(c.library?.zoneTracks('general') ?? [])]).filter(allowed);
  if (songs.length) return pick(songs);

  const ok = unique([...user, ...list]).filter(allowed);
  if (ok.length) return pick(ok);
  if (i.sacred) return 'temple-calm';
  if (i.calm) return night ? 'night-city' : 'adda-lofi';
  return null;
}

interface Playing {
  id: string;
  key: string;
  handle: TrackHandle;
  startedAt: number;
  volume: number;
}

export interface MusicManagerOptions {
  radio: Radio;
  /** Crossfade seconds, clamped to 2..4. */
  crossfade?: number;
  /** Minimum seconds between non-urgent track changes. */
  minDwell?: number;
}

export class MusicManager {
  private readonly radio: Radio;
  readonly crossfade: number;
  private readonly minDwell: number;
  private library: MusicLibrary | null = null;
  private cur: Playing | null = null;
  private out: { handle: TrackHandle; endsAt: number } | null = null;
  private lastSwitch = -Infinity;
  private retryAt = -Infinity;
  private rotation = 0;
  private lastRadio = false;
  private lastInput: MusicInput | null = null;

  constructor(
    private readonly backend: MusicBackend,
    o: MusicManagerOptions,
  ) {
    this.radio = o.radio;
    this.crossfade = Math.min(4, Math.max(2, o.crossfade ?? 3));
    this.minDwell = o.minDwell ?? 10;
  }

  setLibrary(lib: MusicLibrary | null): void {
    this.library = lib;
  }

  info = (id: string): TrackInfo | undefined => {
    const base = TRACK_INFO[id];
    return this.library ? this.library.info(id, base) : base;
  };

  get state(): MusicState {
    if (this.out) return 'crossfading';
    return this.cur ? 'playing' : 'idle';
  }

  get currentId(): string | null {
    return this.cur?.id ?? null;
  }

  /** Label of what is playing (station name prefixed when the radio is the source). */
  label(): Label | null {
    if (!this.cur) return null;
    const t = this.info(this.cur.id);
    if (!t) return null;
    const st = this.lastRadio ? this.radio.label() : null;
    if (st)
      return { bengali: `${st.bengali} · ${t.bengali}`, english: `${st.english} · ${t.english}` };
    return { bengali: t.bengali, english: t.english };
  }

  /** Call every frame with the audio clock time. */
  update(i: MusicInput, now: number): void {
    this.lastInput = i;
    if (this.out && now >= this.out.endsAt) {
      this.out.handle.stop(0.05);
      this.out = null;
    }
    const useRadio = radioActive(i, this.radio);

    // Rotate through multi-track playlists after two loops of a known-length track.
    if (this.cur) {
      const dur = this.info(this.cur.id)?.durationSec;
      if (dur && now - this.cur.startedAt >= Math.max(60, dur * 2)) {
        this.rotation++;
        this.cur.startedAt = now;
      }
    }

    const id = selectTrack(i, {
      radio: this.radio,
      library: this.library,
      info: this.info,
      rotation: this.rotation,
    });
    const key = id ? `${id}|${useRadio ? 'r' : ''}` : '';
    const cur = this.cur;

    if (cur && key === cur.key) {
      const v = this.volumeFor(cur.id, i);
      if (Math.abs(v - cur.volume) > 0.01) {
        cur.handle.fadeTo(v, 1.5);
        cur.volume = v;
      }
      this.lastRadio = useRadio;
      return;
    }
    if (!cur && !id) return;
    if (!cur && now < this.retryAt) return;

    const urgent =
      !cur ||
      useRadio !== this.lastRadio ||
      (i.sacred && !this.info(cur.id)?.sacredSafe) ||
      (i.calm && !this.info(cur.id)?.calm);
    if (!urgent && now - this.lastSwitch < this.minDwell) return;
    this.switchTo(id, key, useRadio, i, now);
  }

  /** Fades everything out (e.g. on mute-all or leaving the game). */
  stop(now: number): void {
    this.switchTo(null, '', false, this.lastInput ?? EMPTY_INPUT, now);
  }

  private volumeFor(id: string, i: MusicInput): number {
    const base = this.info(id)?.level ?? 0.7;
    const boost =
      i.pujaBoost && (id === 'puja-festive' || id === 'dhunuchi') ? Math.min(1.3, i.pujaBoost) : 1;
    return Math.min(1, base * (i.calm ? 0.6 : 1) * boost);
  }

  private switchTo(
    id: string | null,
    key: string,
    useRadio: boolean,
    i: MusicInput,
    now: number,
  ): void {
    const fade = this.crossfade;
    if (this.out) {
      this.out.handle.stop(0.2); // an earlier fade-out is still running: drop it quickly
      this.out = null;
    }
    if (this.cur) {
      this.cur.handle.fadeTo(0, fade);
      this.out = { handle: this.cur.handle, endsAt: now + fade };
      this.cur = null;
    }
    this.lastSwitch = now;
    this.lastRadio = useRadio;
    if (!id) return;
    const volume = this.volumeFor(id, i);
    const handle = this.backend.start(id, { volume, fadeIn: fade, radio: useRadio });
    if (handle) this.cur = { id, key, handle, startedAt: now, volume };
    else this.retryAt = now + 5;
  }
}

const EMPTY_INPUT: MusicInput = {
  zone: 'general',
  hour: 12,
  night: 0,
  sacred: false,
  calm: false,
  inVehicle: false,
};
