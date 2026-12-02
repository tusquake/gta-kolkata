# Music and ambience

All music in GTA Kolkata is **original and synthesised** in the browser with Web Audio plus a small
sequencer. No recordings, no existing melodies or lyrics. Code lives in `apps/web/src/audio/`.

## How it works

| Piece                    | File                | Job                                                                                       |
| ------------------------ | ------------------- | ----------------------------------------------------------------------------------------- |
| `Sequencer`              | `sequencer.ts`      | Lookahead scheduler on the audio clock: tempo changes/ramps, tempo curves, swing, loops   |
| Scale helpers            | `scales.ts`         | Semitone tables (bhairavi-, yaman-, pilu-like, bhupali, ionian, dorian, mixolydian)       |
| Instruments              | `instruments.ts`    | dhak, kashor, tabla, brush, shaker, rail clatter, ding; harmonium, bansuri, ektara, tanpura, piano, bass, pad, shankha, ghanta |
| Tracks (data)            | `tracks.ts`         | 10 looping compositions as note/pattern strings, 30-90 s each                             |
| `SynthTrack`             | `trackPlayer.ts`    | Turns a track into scheduled instrument hits                                              |
| `MusicManager`           | `musicManager.ts`   | Chooses a track from zone/time/festival/season/calm/sacred/vehicle and crossfades         |
| Zones                    | `zones.ts`          | `ZONE_PLAYLISTS`, sacred zones, spatial ambience weights                                  |
| `Radio`                  | `radio.ts`          | In-vehicle stations                                                                       |
| `AudioMixer`             | `mixer.ts`          | Buses music/ambience/voice/effects, persisted volumes, master mute, limiter               |
| Ambience                 | `ambience.ts`       | Calm street murmur, rain, crickets, river, engine                                         |
| Drop-in files            | `manifest.ts`, `musicBackend.ts` | `assets/audio/music/manifest.json` overrides                                  |
| `AudioEngine`            | `audioEngine.ts`    | Public facade used by `game.ts`                                                           |

Signal path: `track gain -> (car-radio band-limit) -> music bus -> compressor -> bus volume -> master -> limiter -> speakers`.
Ambience and effects go through their own buses into the same master.

### Track notation

Percussion: one character per sixteenth step (`.` rest). Patterns repeat; their length must divide the loop.
Melody: tokens `degree[,degree...]/length[@velocity]`, `_/n` = rest, degrees index the track's scale
(negative = below the tonic, 7 in a 7-note scale = tonic one octave up). Parts must add up to the loop length exactly
so the loop is seamless; `validateTrack` and the tests enforce that and the 30-90 s duration.

### Selection rules (`selectTrack`)

1. In a vehicle with the radio on (and not `sacred`): the station's tracks. `Silence` = no music.
2. Otherwise the zone playlist (`ZONE_PLAYLISTS[zone]`, `general` as fallback). User files for that zone come first.
3. `festival: 'puja'` adds `puja-festive` (and `dhunuchi` at night) in festive zones; `festival: 'mahalaya'` adds `mahalaya-dawn` at 03:00-09:00.
4. At night (`night > 0.6` or 22:00-05:00) most zones switch to `night-city`; Park Street, the pandals, trams, metro and worship places keep their own.
5. `season: 'monsoon'` prefers the tea-stall loop, `autumn` prefers Baul in `general`.
6. `sacred`: only sacred-safe tracks (no percussion): `temple-calm`, `mahalaya-dawn`, `night-city`. The audio engine also mutes horns.
7. `calm`: only calm tracks, music at 60% volume, quieter ambience, no stingers.
8. Playlists rotate after two loops. Changes closer than 10 s are ignored unless a safety rule (sacred, calm, radio) demands them. Crossfade is 3 s (clamped to 2-4 s).

Worship places: Hindu and Jain temples get `temple-calm` (tanpura, soft temple bells, pad). The mosque, churches and Mother House get only the
quiet `night-city` pad: no bells or drums.

## API for the game (`AudioEngine`)

`update(state)` takes the old fields plus optional `zone`, `hour`, `season`, `festival`, `vehicle`, `sacred`, `calm`, `engine`.
Without `zone` the engine uses `puja` near the pandals and `general` elsewhere. Also: `setBusVolume(bus, v)`, `getBusVolume(bus)`,
`nextStation()`, `setRadio(on)`, `currentTrackLabel()`, `stinger(name)`, `setCalm(on)`, plus the old `horn`, `bell`, `chime`, `siren`, `toggleMute`.

## Adding things

- **A track**: add a `TrackDef` to `tracks.ts` and to the `TRACKS` list; run the tests (they validate length, bars and loudness).
- **A zone**: add the zone id to a group in `zones.ts` (`ZONE_PLAYLISTS`, optionally `ZONE_AMBIENCE`, `SACRED_ZONES`).
- **A radio station**: add an entry to `RADIO_STATIONS` in `radio.ts` (track ids; empty = silence).
- **An instrument**: write a function in `instruments.ts`, register it in `PERC` or `MEL`, add its name to the `PercInst`/`MelInst` types.

## Dropping in licensed music

See `assets/audio/music/README.md`. Put `.mp3`/`.ogg` files in `assets/audio/music/`, add `manifest.json` (example provided),
and entries replace a built-in track id or add a file to a zone. The manifest is optional and fetched silently at start.

## Licensing

The built-in music is original code-generated material written for this project; the rhythms are generic patterns
and the melodies are new. Do not add recordings or transcriptions of existing songs (including Mahalaya recordings, Baul songs
or film music) unless you hold the rights. Files you drop into `assets/audio/music/` are your responsibility.
