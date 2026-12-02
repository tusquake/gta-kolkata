import { describe, expect, it } from 'vitest';
import { LANDMARKS } from '../world/landmarkIds';
import { MusicLibrary, parseManifest } from './manifest';
import {
  MusicManager,
  isNight,
  selectTrack,
  type MusicBackend,
  type MusicInput,
  type StartOptions,
  type TrackHandle,
} from './musicManager';
import { Radio } from './radio';
import { TRACK_INFO, TRACKS } from './tracks';
import { SPECIAL_ZONES, ZONE_PLAYLISTS, isSacredZone } from './zones';

const day: MusicInput = {
  zone: 'general',
  hour: 12,
  night: 0,
  sacred: false,
  calm: false,
  inVehicle: false,
};
const input = (o: Partial<MusicInput> = {}): MusicInput => ({ ...day, ...o });

function sel(
  i: MusicInput,
  radio = new Radio(),
  library: MusicLibrary | null = null,
  rotation = 0,
) {
  const info = (id: string) => (library ? library.info(id, TRACK_INFO[id]) : TRACK_INFO[id]);
  return selectTrack(i, { radio, library, info, rotation });
}

describe('ZONE_PLAYLISTS', () => {
  it('covers every landmark and special zone with known tracks', () => {
    for (const l of LANDMARKS) expect(ZONE_PLAYLISTS[l.id], l.id).toBeDefined();
    for (const z of SPECIAL_ZONES) expect(ZONE_PLAYLISTS[z], z).toBeDefined();
    for (const [zone, list] of Object.entries(ZONE_PLAYLISTS))
      for (const id of list) expect(TRACKS[id], `${zone} -> ${id}`).toBeDefined();
  });

  it('gives worship places only sacred-safe, percussion-free music', () => {
    for (const id of [
      'dakshineswar-kali-temple',
      'belur-math',
      'kalighat-temple',
      'pareshnath-jain-temple',
      'nakhoda-mosque',
      'st-pauls-cathedral',
      'armenian-church',
      'mother-house',
    ]) {
      expect(isSacredZone(id), id).toBe(true);
      for (const t of ZONE_PLAYLISTS[id]!)
        expect(TRACK_INFO[t]!.sacredSafe, `${id} ${t}`).toBe(true);
    }
  });
});

describe('selectTrack', () => {
  it('maps zones to their tracks by day', () => {
    expect(sel(input({ zone: 'park-street' }))).toBe('park-street-jazz');
    expect(sel(input({ zone: 'river' }))).toBe('baul-river');
    expect(sel(input({ zone: 'maidan' }))).toBe('baul-maidan');
    expect(sel(input({ zone: 'tram' }))).toBe('tram-soundscape');
    expect(sel(input({ zone: 'puja' }))).toBe('puja-festive');
    expect(sel(input({ zone: 'mahalaya' }))).toBe('mahalaya-dawn');
    expect(sel(input({ zone: 'dakshineswar-kali-temple', sacred: true }))).toBe('temple-calm');
  });

  it('rotates through a playlist', () => {
    const a = sel(input({ zone: 'puja' }), new Radio(), null, 0);
    const b = sel(input({ zone: 'puja' }), new Radio(), null, 1);
    expect([a, b]).toEqual(['puja-festive', 'dhunuchi']);
  });

  it('never picks loud or percussive music when sacred, even in a festival', () => {
    for (const zone of ['general', 'puja', 'park-street', 'maidan', 'belur-math']) {
      for (const festival of [undefined, 'puja', 'mahalaya']) {
        for (let r = 0; r < 4; r++) {
          const id = sel(input({ zone, festival, sacred: true, hour: 20 }), new Radio(), null, r);
          expect(TRACK_INFO[id!]!.sacredSafe, `${zone}/${festival}/${r}: ${id}`).toBe(true);
        }
      }
    }
  });

  it('ignores the car radio in sacred places', () => {
    const radio = new Radio();
    radio.setOn(true);
    radio.setStation('puja-fm');
    const id = sel(input({ zone: 'belur-math', sacred: true, inVehicle: true }), radio);
    expect(id).toBe('temple-calm');
  });

  it('only picks calm tracks in calm mode, whatever the zone', () => {
    for (const zone of [...SPECIAL_ZONES, 'hogg-market', 'victoria-memorial']) {
      for (let r = 0; r < 3; r++) {
        const id = sel(input({ zone, calm: true, festival: 'puja' }), new Radio(), null, r);
        expect(TRACK_INFO[id!]!.calm, `${zone}: ${id}`).toBe(true);
      }
    }
  });

  it('uses the quiet night track at night but keeps Park Street jazz', () => {
    expect(isNight({ hour: 23, night: 0 })).toBe(true);
    expect(isNight({ hour: 12, night: 0.9 })).toBe(true);
    expect(isNight({ hour: 12, night: 0.1 })).toBe(false);
    expect(sel(input({ zone: 'hogg-market', hour: 23, night: 1 }))).toBe('night-city');
    expect(sel(input({ zone: 'park-street', hour: 23, night: 1 }))).toBe('park-street-jazz');
  });

  it('adds festive music in Durga Puja season and Mahalaya at dawn', () => {
    expect(sel(input({ zone: 'general', festival: 'puja' }))).toBe('puja-festive');
    expect(
      sel(input({ zone: 'general', festival: 'puja', hour: 21, night: 1 }), new Radio(), null, 1),
    ).toBe('dhunuchi');
    expect(sel(input({ zone: 'general', festival: 'mahalaya', hour: 5 }))).toBe('mahalaya-dawn');
    expect(sel(input({ zone: 'general', festival: 'mahalaya', hour: 15 }))).not.toBe(
      'mahalaya-dawn',
    );
    expect(sel(input({ zone: 'park-street', festival: 'puja' }))).toBe('park-street-jazz');
  });

  it('prefers the tea-stall loop in the monsoon', () => {
    expect(sel(input({ zone: 'maidan', season: 'monsoon' }))).toBe('adda-lofi');
  });

  it('plays the radio station in a vehicle, silence on the Silence station', () => {
    const radio = new Radio();
    radio.setOn(true);
    radio.setStation('baul-beats');
    expect(sel(input({ inVehicle: true, zone: 'park-street' }), radio)).toBe('baul-river');
    radio.setStation('silence');
    expect(sel(input({ inVehicle: true }), radio)).toBeNull();
    radio.setOn(false);
    expect(sel(input({ inVehicle: true, zone: 'park-street' }), radio)).toBe('park-street-jazz');
    radio.setOn(true);
    radio.setStation('puja-fm');
    expect(sel(input({ inVehicle: false }), radio)).not.toBe('puja-festive'); // on foot: no radio
  });

  it('lets a manifest zone file win', () => {
    const lib = new MusicLibrary(
      parseManifest({ tracks: [{ file: 'a.mp3', zone: 'park-street' }] }).entries,
    );
    expect(sel(input({ zone: 'park-street' }), new Radio(), lib)).toBe('file:a.mp3');
    // ...but not in Calm mode unless declared calm
    expect(sel(input({ zone: 'park-street', calm: true }), new Radio(), lib)).not.toBe(
      'file:a.mp3',
    );
  });
});

// ---- state machine with a fake backend ----------------------------------------------------

class FakeHandle implements TrackHandle {
  volume = 0;
  fades: { v: number; s: number }[] = [];
  stopped = false;
  stopSeconds = -1;
  constructor(
    readonly id: string,
    readonly opts: StartOptions,
  ) {
    this.volume = opts.volume;
  }
  fadeTo(v: number, s: number): void {
    this.fades.push({ v, s });
  }
  stop(s: number): void {
    this.stopped = true;
    this.stopSeconds = s;
  }
}
class FakeBackend implements MusicBackend {
  handles: FakeHandle[] = [];
  fail = false;
  start(id: string, o: StartOptions): TrackHandle | null {
    if (this.fail) return null;
    const h = new FakeHandle(id, o);
    this.handles.push(h);
    return h;
  }
}

function make(crossfade = 3) {
  const backend = new FakeBackend();
  const radio = new Radio();
  const mm = new MusicManager(backend, { radio, crossfade, minDwell: 10 });
  return { backend, radio, mm };
}

describe('MusicManager', () => {
  it('starts idle, then fades the first track in', () => {
    const { backend, mm } = make();
    expect(mm.state).toBe('idle');
    expect(mm.label()).toBeNull();
    mm.update(input({ zone: 'maidan' }), 0);
    expect(mm.state).toBe('playing');
    expect(backend.handles).toHaveLength(1);
    expect(backend.handles[0]!.id).toBe('baul-maidan');
    expect(backend.handles[0]!.opts.fadeIn).toBe(3);
    expect(mm.label()).toEqual({ bengali: 'ময়দানের বাউল', english: 'Baul on the Maidan' });
  });

  it('clamps the crossfade to 2..4 seconds', () => {
    expect(make(0.5).mm.crossfade).toBe(2);
    expect(make(30).mm.crossfade).toBe(4);
  });

  it('crossfades on a zone change and releases the old track when the fade ends', () => {
    const { backend, mm } = make(3);
    mm.update(input({ zone: 'maidan' }), 0);
    mm.update(input({ zone: 'park-street' }), 20);
    expect(mm.state).toBe('crossfading');
    const [old, next] = backend.handles as [FakeHandle, FakeHandle];
    expect(old.fades.at(-1)).toEqual({ v: 0, s: 3 });
    expect(old.stopped).toBe(false);
    expect(next.id).toBe('park-street-jazz');
    mm.update(input({ zone: 'park-street' }), 22);
    expect(mm.state).toBe('crossfading');
    mm.update(input({ zone: 'park-street' }), 23.1);
    expect(mm.state).toBe('playing');
    expect(old.stopped).toBe(true);
    expect(mm.currentId).toBe('park-street-jazz');
  });

  it('debounces quick zone changes but not safety changes', () => {
    const { backend, mm } = make();
    mm.update(input({ zone: 'maidan' }), 0);
    mm.update(input({ zone: 'park-street' }), 4); // within minDwell: ignored
    expect(mm.currentId).toBe('baul-maidan');
    mm.update(input({ zone: 'park-street', sacred: true }), 5); // sacred is urgent
    expect(mm.currentId).toBe('temple-calm');
    expect(backend.handles.map((h) => h.id)).toEqual(['baul-maidan', 'temple-calm']);
  });

  it('drops a still-fading track quickly if another switch happens mid-crossfade', () => {
    const { backend, mm } = make(4);
    mm.update(input({ zone: 'maidan' }), 0);
    mm.update(input({ zone: 'park-street' }), 20);
    mm.update(input({ zone: 'park-street', calm: true }), 21); // calm forces a calm track
    const [a, b, c] = backend.handles as [FakeHandle, FakeHandle, FakeHandle];
    expect(a.stopped).toBe(true);
    expect(a.stopSeconds).toBeLessThan(0.5);
    expect(b.fades.at(-1)!.v).toBe(0);
    expect(TRACK_INFO[c.id]!.calm).toBe(true);
    expect(mm.state).toBe('crossfading');
  });

  it('turns music down in calm mode without restarting a calm track', () => {
    const { backend, mm } = make();
    mm.update(input({ zone: 'hogg-market' }), 0); // adda-lofi is calm
    const h = backend.handles[0]!;
    const v0 = h.volume;
    mm.update(input({ zone: 'hogg-market', calm: true }), 1);
    expect(backend.handles).toHaveLength(1);
    expect(h.fades.at(-1)!.v).toBeCloseTo(v0 * 0.6, 6);
  });

  it('boosts festive tracks only for the puja mission', () => {
    const { backend, mm } = make();
    mm.update(input({ zone: 'puja', pujaBoost: 1.6 }), 0);
    expect(backend.handles[0]!.opts.volume).toBeCloseTo(Math.min(1, 0.85 * 1.3), 6);
  });

  it('switches to the radio (filtered) in a vehicle and fades it out on foot', () => {
    const { backend, radio, mm } = make();
    radio.setOn(true);
    radio.setStation('puja-fm');
    mm.update(input({ zone: 'maidan' }), 0);
    expect(backend.handles[0]!.opts.radio).toBe(false);
    mm.update(input({ zone: 'maidan', inVehicle: true }), 1); // urgent: radio flag changed
    expect(backend.handles[1]!.id).toBe('puja-festive');
    expect(backend.handles[1]!.opts.radio).toBe(true);
    expect(mm.label()!.english).toBe('Puja FM · Puja Festive');
    mm.update(input({ zone: 'maidan', inVehicle: false }), 2);
    expect(backend.handles[2]!.id).toBe('baul-maidan');
    expect(mm.label()!.english).toBe('Baul on the Maidan');
  });

  it('goes silent on the Silence station and recovers', () => {
    const { radio, mm } = make();
    radio.setOn(true);
    radio.setStation('silence');
    mm.update(input({ zone: 'maidan', inVehicle: true }), 0);
    expect(mm.state).toBe('idle');
    radio.setOn(false);
    mm.update(input({ zone: 'maidan', inVehicle: true }), 1);
    expect(mm.state).toBe('playing');
  });

  it('backs off after a backend failure instead of retrying every frame', () => {
    const { backend, mm } = make();
    backend.fail = true;
    mm.update(input(), 0);
    mm.update(input(), 0.016);
    expect(mm.state).toBe('idle');
    backend.fail = false;
    mm.update(input(), 1);
    expect(backend.handles).toHaveLength(0);
    mm.update(input(), 6);
    expect(backend.handles).toHaveLength(1);
  });

  it('rotates a multi-track playlist after two loops', () => {
    const { backend, mm } = make();
    mm.update(input({ zone: 'puja' }), 0);
    expect(backend.handles[0]!.id).toBe('puja-festive');
    const loop = TRACK_INFO['puja-festive']!.durationSec!;
    mm.update(input({ zone: 'puja' }), loop * 2 + 1);
    expect(backend.handles.at(-1)!.id).toBe('dhunuchi');
  });

  it('stop() fades everything out', () => {
    const { backend, mm } = make();
    mm.update(input(), 0);
    mm.stop(1);
    expect(backend.handles[0]!.fades.at(-1)!.v).toBe(0);
    expect(mm.currentId).toBeNull();
  });
});
