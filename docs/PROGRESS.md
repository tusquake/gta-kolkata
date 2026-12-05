# Progress checklist

Updated after every work chunk. If work is interrupted, resume from the first unchecked item.

## A. Fixes
- [x] Interaction rewrite (event.code, 6 m footprint reach, glow+ring highlight, bilingual prompt, touch button) — core/interaction.ts, core/highlight.ts
- [x] Safe exit placement (driver side, other side, behind, front, above) + tests for every wheeled vehicle, parked/moving/walled/quay (core/playSession.test.ts; boats pending the vehicle workstream)
- [x] Compact HUD (money, chaos, time icon, one-line objective; hold Tab or tap to expand)
- [ ] Calm ambience (quiet spatial murmur, Calm mode toggle)
- [~] Playwright screenshot service (e2e/, `make shots`; first run pending image download)

## B. Kolkata visual overhaul
- [ ] 12+ building archetypes with randomised wear/colour/signage
- [ ] Blue-and-white railings, flyover pillars, bridge edges
- [ ] Tram tracks inlaid in the road, cobblestones in BBD Bagh
- [ ] Gas-lamp lamp posts, tangled wires, hand-painted walls, cinema hoardings, bamboo scaffolding
- [ ] Bengali signage using the bundled Noto Sans Bengali font
- [ ] Seasons: Shorot, Borsha, Sheet, Grishmo, Boshonto + Kolkata colour grade
- [ ] Banyan trees, kash flowers, shiuli
- [ ] GLB loader path with fallback + tested loader (tiny sample GLB)
- [ ] LOD / instancing performance

## C. Landmarks (45 incl. the existing 6)
- [ ] Workstream A: 14 religious/heritage landmarks
- [ ] Workstream B: 25 civic/culture/nature landmarks
- [x] Metro line and stations (ridable): 8 stations, under-river link, cab view, picker (src/metro)
- [ ] Info cards, audio zones, activity/collectible per landmark
- [~] Sacred-site rules: muted horns, no chaos/police/ped bumps done; traffic slow-down pending

## D. Vehicles
- [x] Taxi, bus, auto, rickshaw, tram (existing) + toto, motorbike, truck
- [ ] Scooter, bicycle, cycle-rickshaw, cycle-van, mini-bus, Ambassador-style car, ambulance
- [ ] Horse carriage, nouka, drivable ferry, Metro (ride only)
- [ ] Personalisation (colour, garlands, bells, lorry art), garage, taxi stand
- [ ] Per-vehicle handling/sound/enter-exit tests

## E. Music and audio
- [ ] Original sequenced music (dhak, kashor, shankha, ghanta, harmonium/flute/ektara)
- [ ] Mahalaya dawn, Baul loops, Park Street jazz, tram/bus soundscape
- [ ] Music manager (zones, crossfade, radio stations, mixer), drop-in `assets/audio/music/`

## F. Story and Bengali touch
- [ ] 200+ dialogue lines with `reviewed` flag
- [ ] Kothar Khata, Thakuma's chithi, Kolkata Kothakata codex
- [ ] Story mode "Ghore Pherar Golpo" with original characters
- [ ] Bengali/English toggle, Bengali numerals, Bengali mission names

## G. Missions and mini-games
- [ ] 15+ new missions (taxi, delivery, tram, metro, photo, food trail, book hunt, ferry, races, pandal parikrama, kites...)
- [ ] Mini-games: football, cricket, carrom, cha/phuchka rush, daam-dor haggling, bus conductor, hilsa weigh, dhunuchi rhythm, adda table games

## H. Festivals, food, achievements, shop, photo mode
- [ ] Festival calendar + decorations/activities
- [ ] Food system and codex (stamina)
- [ ] Achievements "Pran-er Kotha", rewards shop, photo mode

## I. Everyday life, accessibility
- [ ] Crowds, animals, kites, ulu/conch, school children, tiffin office-goers
- [ ] Accessibility (subtitle size, colour-blind-safe, reduced motion), settings screen

## J. Final
- [ ] Performance pass + dev frame-time report
- [ ] Screenshot review loop done
- [ ] Docs: README, ARCHITECTURE, ASSETS, DIALOGUE, KNOWN_GAPS
- [ ] Final report

## Update: combat, cheats, story arc 2, Hindi, extras
- Combat (`combat/`): health, melee, wanted stars 0-5, BUSTED / WASTED respawns, night goons.
- Cheats (`game/cheats.ts`): 15 original codes typed after the backtick key.
- Mission log (key 1) and arc 2 "Raater Shohor" (14 missions, two protagonists).
- Hindi conversation language and UI language; Hindi TTS voice when available.
- Photo postcard, Puja night event, daily challenge, pandals you can walk into, guide card.
- 789 tests, tsc and eslint clean at the time of writing.
