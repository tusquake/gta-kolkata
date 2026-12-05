# GTA Kolkata

An original, GTA-inspired open-world browser game set in a stylised Kolkata: drive a yellow taxi
across Howrah Bridge, ride the tram down Park Street, dodge monsoon rain and friendly cartoon
police, and visit the Durga Puja pandals at night. TypeScript + Vite + Three.js + Rapier in the
browser, Fastify + PostgreSQL for saves and leaderboards, everything runs with Docker.

All characters, art and story are original. No Rockstar assets, brand logos or real people.

## Play it now

**https://gta-kolkata.pages.dev/** runs in any modern desktop browser (Chrome, Edge, Firefox,
Safari), no install and no sign-up. Click **Play**, then follow the guide card at the top of the
screen. Your progress is saved in your own browser. A gamepad works too, and phones get on-screen
touch controls. A short in-game tour opens on your first visit (reopen it with **How to play** on the title screen); the
two-minute written version is [docs/HOW_TO_PLAY.md](docs/HOW_TO_PLAY.md). The site is hosted for free on
Cloudflare Pages (see [docs/DEPLOY.md](docs/DEPLOY.md)).

## Screenshots

Taken from the running game in headless Chromium (`make shots`).

| | |
|---|---|
| ![A Kolkata street by day](docs/screenshots/street-day.png) **Street by day** | ![Golden hour on the road](docs/screenshots/street-golden.png) **Golden hour** |
| ![A Durga Puja pandal with fairy lights and the idol](docs/screenshots/pandal-street.png) **A roadside Durga Puja pandal you can walk into** | ![The big Puja pandal district at night](docs/screenshots/puja-night.png) **Puja district at night** |
| ![Victoria Memorial with a mission marker](docs/screenshots/victoria.png) **Victoria Memorial, with a mission start** | ![Vehicles parked near the start](docs/screenshots/vehicle-lot.png) **Vehicles to drive** |
| ![A street at night](docs/screenshots/street-night.png) **Night street** | ![The expanded HUD](docs/screenshots/hud-expanded.png) **Expanded HUD (Tab)** |

The card at the top is the guide: it tells you what to do next and points an arrow at the goal.

## Quick start (run it yourself)

Requires Docker with Compose v2. No Node install needed. (Playing online? Use the link above.)

```bash
docker compose up --build
```

Then open **http://localhost:5173** and click **Play**.

| Service | URL                          | Notes                        |
| ------- | ---------------------------- | ---------------------------- |
| web     | http://localhost:5173        | Vite dev server, hot reload  |
| api     | http://localhost:3000/health | Fastify, hot reload via tsx  |
| db      | localhost:5432               | Postgres 16, volume `pgdata` |

Optional: `cp .env.example .env` to change ports/credentials. The first load builds a lot of world
at once, so give it a few seconds (a "Loading Kolkata" screen shows).

## Controls

| Input                      | Action                                                            |
| -------------------------- | ----------------------------------------------------------------- |
| click canvas               | capture the mouse (Esc opens the pause menu); drag to look if capture is blocked |
| W A S D / arrows           | walk, or accelerate / brake / steer in a vehicle                  |
| Shift / Space              | run / jump (Space = handbrake while driving)                      |
| F                          | enter or leave a vehicle, board or leave the tram                 |
| E                          | start a mission while standing in a yellow beacon                 |
| H                          | horn (nearby people react, and so does the traffic)               |
| R / G / M                  | cycle weather / graphics quality / mute                           |
| P                          | pause menu (save, load, quality, weather, sound, scores)          |
| V, `[` `]`, hold T         | free camera / step the clock an hour / fast-forward time          |
| `.` or left click          | punch (3-hit combo); Shift + `.` heavy swing; `,` kick            |
| Digit 1                    | mission log: every mission by story, with a Track waypoint        |
| Digit 2                    | phone: contacts, quick travel, gigs, your properties              |
| Digit 3                    | stats: level, streak, skills, reputation, postcards found         |
| Digit 4                    | radio station picker                                              |
| Digit 5                    | Kolkata Guide: Puja programme, food quests, quizzes, history trail |
| Digit 6                    | give a gift to a friend you are talking to (raises the bond)      |
| Digit 7                    | copy a share link to this spot, time and weather                  |
| Digit 8 / Digit 9          | emote wheel / sit down on a bench or stool                        |
| `;` hold / `'`             | block / dodge-roll in a fight                                     |
| `\`                        | camera while driving: chase, cockpit, cinematic                   |
| F3                         | performance overlay (FPS, draw calls, copy report)                |
| I                          | full-screen city map                                              |
| X / Q / Z                  | talk to someone / eat at a stall / always-run                     |
| `/`                        | show or hide the guide card                                       |
| `` ` `` then a code        | cheat mode (12 s), e.g. `ROSOGOLLA` for money; list in Settings (U) |

Touch devices get an on-screen joystick, look pad and buttons automatically.

## What to do

- **A living city:** fishing boats and bathers at the ghats, dawn flower and fish markets, stray dogs
  and cows, washing lines and balcony life, yoga on the Maidan, and waterlogged streets in monsoon.
- **Style and street life:** a tailor with outfits, hawkers and street performers, emotes, sitting at
  tea stalls, and crowds that dress for the hour. NPCs react to how you look and what you have done.
- **Feel:** surface-aware footsteps, tyre skids, vehicle damage, camera shake, muffled cabins, and
  optional sound captions (Settings).
- **Transport:** ride the bus with a conductor, timetables and "next in N min" chips, police hand
  signals, horn language, tow service from the phone, and cars that overtake cyclists safely.

- **Culture:** the full Durga Puja week with the Bisarjan procession, the Poila Boishakh fair,
  eight street-food quests, phrasebook quizzes and a landmark history trail (key 5).
- **City life:** queues at stops and stalls, cyclists and pullers, kids playing cricket, strangers
  who ask for small errands, and gossip about what you did.
- **Friends and fights:** bonds with 15 characters, a bamboo lathi, block and dodge, a bail
  bondsman, mission medals and replays, hidden missions marked "???" in the log.
- **On the road:** speed cameras and fines, parking bays, headlights and indicators, cockpit camera.
- **Install it:** the live site works as an installable offline app (Add to Home Screen).

- **Earn and grow:** XP and levels, neighbourhood reputation, a daily streak, 50 hidden postcards,
  skills that improve with use, taxi and food-delivery gigs, fuel, flats and tea stalls, and a
  five-race street championship with ghost times.
- **Weather and city life:** wet shiny roads, lightning and thunder, morning mist, shops that
  close at night, rush-hour jams, and storm power cuts.
- **Play your way:** gamepad support, key rebinding (Settings), three save slots, photo filters and
  frames. The full wishlist is in `docs/ROADMAP_100.md`.

- **Follow the guide card** at the top of the screen: it walks you through the basics and points an
  arrow at the next goal.
- **Fight and the law:** punch and kick people (cartoon, no blood or guns). Crimes build a 0-5 star
  wanted level; police chase and can arrest you (BUSTED: a fine) and you can be knocked out (WASTED:
  hospital fee). Places of worship stay calm.
- **Two stories:** *Ghore Pherar Golpo* (Arc 1) and *Raater Shohor* (Arc 2, switch between Rudra and
  Mithu). Open the mission log (1) to see everything.
- **Events:** Puja night (stand at the main pandal at night and press E), a daily challenge, and
  postcards from photo mode (C).
- **Hindi:** Settings (U) lets people converse in Hindi instead of Bengali, and the interface can be
  switched to Hindi.

- **Missions** (yellow beacons on the minimap): *Taxi Run*, *Howrah Bridge Dash* (race), *Postcards
  from Kolkata* (collect at six landmarks), *Runaway Auto* (chase it down Park Street), *Durga Puja
  Night*. Rewards are rupees; scores go to the API leaderboard.
- **Chaos meter**: bumping pedestrians (they tumble comically and get up), crashing, running red
  lights and horn spam raise it. At 60% friendly police cars chase you; lose them or get a small fine.
- **Weather and time**: day/night cycle with hazy golden hours; monsoon rain makes roads wet and
  reflective.
- **Dialogue**: pedestrians, shopkeepers, drivers and taxi fares talk in Bengali script with
  romanised text and English meaning (subtitles and speech bubbles). See [docs/dialogue.md](docs/dialogue.md).
- **Saving**: automatic every 45 s and after missions, or from the pause menu. Saves go to the API
  and to this browser (localStorage) so the game works with the API down.

## Commands

| Command      | Does                                   |
| ------------ | -------------------------------------- |
| `make up`    | start the dev stack                    |
| `make down`  | stop it (`make down V=1` wipes the DB) |
| `make logs`  | tail logs                              |
| `make test`  | Vitest (web + api) in containers       |
| `make lint`  | ESLint + Prettier check                |
| `make build` | production images (nginx + node)       |
| `make prod`  | production-like stack on :8080         |

Production uses `docker-compose.prod.yml` and needs `POSTGRES_USER`, `POSTGRES_PASSWORD` and
`POSTGRES_DB` in the environment or `.env`.

## Deploying

The live site is a static Vite build on Cloudflare Pages (free). To publish an update:

```bash
docker compose exec -T web npx vite build
cd apps/web && npx wrangler@3 pages deploy dist --project-name gta-kolkata --branch main
```

First-time setup and the Git-connected option are in [docs/DEPLOY.md](docs/DEPLOY.md).

## Project layout

```
apps/web     game client, organised by system (see docs/architecture.md)
apps/api     Fastify API: /health, /saves/:slot, /leaderboard
assets/      models, textures, audio, decoders (see assets/README.md for how to add real assets)
scripts/     optional tools, e.g. OpenStreetMap road import (docs/osm-import.md)
docs/        architecture, dialogue guide, OSM import
```

## Adding content

- **Dialogue lines**: edit `apps/web/src/dialogue/dialogues.json`, see [docs/dialogue.md](docs/dialogue.md).
- **Real 3D models / sounds**: see [assets/README.md](assets/README.md).
- **Real Kolkata roads**: `node scripts/osm-import.mjs --fetch`, see [docs/osm-import.md](docs/osm-import.md).
- **A new vehicle**: add a `VehicleSpec` in `apps/web/src/vehicles/vehicleSpecs.ts` and a body in
  `vehicleModels.ts`; the headless handling tests in `vehiclePhysics.test.ts` cover every spec.
- **A new mission**: add a definition to `apps/web/src/missions/defs.ts` (steps: goto, collect,
  dwell, chase, timer).

## Troubleshooting

- **Port already in use** — set `WEB_PORT` / `API_PORT` / `DB_PORT` in `.env`.
- **Hot reload doesn't fire (Windows/WSL2, some Macs)** — set `CHOKIDAR_USEPOLLING=true` in `.env`.
  On WSL2 keep the repo inside the Linux filesystem (`~/…`), not `/mnt/c/…`; it is far faster.
- **Changed `package.json` but the new dependency is missing** — `node_modules` lives in named
  volumes; run `docker compose down -v && docker compose up --build`.
- **Linux file ownership** — containers run as the non-root `node` user (uid 1000); if your uid
  differs and you hit permission errors on bind mounts, `chown -R 1000:1000 apps`.
- **Blank page / "WebGL2 unavailable"** — enable hardware acceleration in your browser. Containers
  need no GPU; rendering happens in your browser.
- **Slow or choppy** — press `G` for a lower quality preset (the game also lowers it once by itself
  if it stays slow). Low skips post-processing and shrinks shadows and view distance.
- **No sound** — browsers start audio only after a click or key press; check `M` isn't muted.
- **API shows "unreachable"** — `docker compose logs api db`. The API starts even if the DB is
  down (health reports `degraded`) and the game falls back to localStorage saves.
- **Mouse look doesn't capture** — some embedded browsers block pointer lock; drag with the mouse.

## Licences and credits

Game code is yours to license as you wish. The Draco and Basis decoders in `assets/` are copied from
three.js (MIT / Apache-2.0). OpenStreetMap data, if imported, is © OpenStreetMap contributors (ODbL).
