# Architecture

```
apps/web/src
  core/        Game (composition root), loop, input, PlaySession, interaction, cameras, post-fx,
               quality, highlight, asset loader
  physics/     Rapier world, static colliders (banks, bridge, ramps), per-chunk building colliders
  world/       streamed chunks, roads, building archetypes, river, Howrah Bridge, sky/day-night,
               seasons, clouds; landmarks/ (6 original + iconicA 14 + iconicB 25), street life
  metro/       stations, ride simulation (pure), tunnels + kiosks
  vehicles/    17 specs (road + boats), raycast vehicle, boats, models, style/garage, taxi stands
  characters/  procedural people (recolourable), player (kinematic character controller)
  npc/         routes, traffic + lights, pedestrians, tram, ambient life (crows, dogs, kites, adda)
  game/        chaos, police, discovery, settings, culture hub, dialogue director, save mapping
  missions/    runner (state machine), catalog (48 missions), events vocabulary, markers
  story/       Ghore Pherar Golpo chapters, story NPCs, Thakuma's letters, Kothar Khata phrasebook
  culture/     codex, food + stamina, calendar + festivals + seasons, achievements, shop
  dialogue/    238 lines, cooldown picker, subtitles + bubbles
  i18n/        Bengali/English strings, numerals, loading tips, mission names
  minigames/   11 mini-games + host + registry
  audio/       sequencer, instruments, original tracks, music manager, radio, mixer, ambience
  weather/     rain, weather state machine (season-aware)
  ui/          HUD, minimap, menu, settings, photo mode, garage, metro panel, touch controls, fonts
  net/         API client for health, saves and leaderboard (localStorage fallback)
apps/api       Fastify: /health, /saves/:slot, /leaderboard (PostgreSQL)
e2e/           Playwright screenshot runner (make shots)
```

## Frame order (core/game.ts)

input -> Metro/station interaction -> `PlaySession.update` (intent, **physics step**, sync, camera)
-> metro ride camera -> discovery + sacred-site rules -> highlight -> culture (stamina, calendar)
-> NPCs (lights, traffic, pedestrians, tram, drivers) -> missions + events -> story NPCs, ambient
life -> chaos/police -> world (sky, season, weather, streaming) -> audio -> dialogue/minimap ->
post-processing render -> HUD.

## Key decisions

- **Axes**: +x east, +z south, +y up. Vehicle-local +z is forward; heading h means forward =
  (sin h, 0, cos h). Left-hand traffic; the driver sits on the right.
- **Interaction**: reach is measured to the vehicle's footprint (6 m), exit tries driver side,
  other side, behind, front, then on top, with a physics ray check each time; boats only let you
  off near a bank. See `core/interaction.ts` and `core/playSession.test.ts` (every vehicle type).
- **Landmarks** are data (`LandmarkSite`) plus a builder each; the same data drives zones (buildings
  and roads are cleared), discovery, minimap, codex, audio zones and missions.
- **Mission events**: systems report strings (`photo:<id>`, `ate:<food>`, `minigame:<id>:win`,
  `metro:arrive:<station>`...) and event steps complete on them; see `missions/events.ts`.
- **Sacred sites**: inside a worship place's ring horns are muted, chaos is held at zero, police
  and pedestrian bumps are off and music is calm.
- **Quality** (`core/quality.ts`) controls pixel ratio, shadows, stream radius, bloom/SSAO, rain,
  crowd size; an FPS watchdog lowers it once if the game stays slow.
- **Performance**: instancing (bridge steel, lamps, stalls, trees, landmark decor), merged facade
  meshes, chunk streaming, distance culling, fixed pools of NPCs. No multi-mesh LODs except where
  noted in the visual workstream.

## Tests

`make test` runs Vitest for both apps: enter/exit for every vehicle (parked, moving, walled, quay,
boats), headless Rapier handling for all vehicles, missions, dialogue, culture, music manager,
metro, mini-games (including chess perft), seasons, loader, API routes and more.
