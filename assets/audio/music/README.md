# Drop-in music

The game ships **no recordings**: all music is synthesised in the browser from original note data
(`apps/web/src/audio/tracks.ts`). To use your own music, put audio files in this folder and describe
them in `manifest.json`. Everything is optional; with no manifest the built-in tracks play.

Only add music you have the rights to use. Do not add commercial recordings or covers of them.

## Steps

1. Copy `.mp3` or `.ogg` files here (plain file names: letters, digits, space, `.`, `_`, `-`, `(`, `)`).
2. Copy `manifest.example.json` to `manifest.json` and edit it.
3. Reload the game. The file is fetched from `/audio/music/manifest.json` at start; if it is missing
   or invalid the game silently keeps the built-in music (invalid entries are skipped individually).

## `manifest.json` schema

```json
{ "version": 1, "tracks": [ { "file": "x.mp3", "track": "adda-lofi" } ] }
```

| Field   | Type                  | Default    | Meaning                                                                                  |
| ------- | --------------------- | ---------- | ---------------------------------------------------------------------------------------- |
| `file`  | string (required)     |            | `.mp3` / `.ogg` file in this folder                                                      |
| `track` | string                |            | id of a built-in track to **replace** (see list below) or a new custom id                |
| `zone`  | string                |            | zone to play it in: a landmark id, or `park-street`, `maidan`, `river`, `puja`, `mahalaya`, `tram`, `metro`, `general` |
| `gain`  | number 0..2           | `1`        | volume trim (final level is capped at full scale)                                        |
| `loop`  | boolean               | `true`     | loop the file                                                                            |
| `mode`  | `"stream"`/`"decode"` | `"stream"` | `stream` uses an HTMLAudioElement (good for long songs); `decode` loads it into memory   |
| `label` | `{bengali, english}`  | file name  | name shown on the HUD                                                                    |
| `calm`  | boolean               | `false`    | file is quiet enough for Calm mode (replacing a built-in calm track keeps that flag)      |
| `sacred`| boolean               | `false`    | file is suitable in places of worship (no loud percussion)                               |

Each entry needs `track` and/or `zone`. A `zone` entry plays in that zone **before** the built-in
playlist. A `track` entry replaces the built-in track everywhere that track is chosen (zones,
radio stations). Built-in track ids: `puja-festive`, `dhunuchi`, `mahalaya-dawn`, `baul-river`,
`baul-maidan`, `park-street-jazz`, `tram-soundscape`, `temple-calm`, `adda-lofi`, `night-city`.

Crossfades (2-4 s) work for both streamed and decoded files. If a file fails to load or play, the
built-in track with the same id is used instead. Sacred and Calm modes still apply: a file is skipped
there unless it is declared `sacred` / `calm`.
