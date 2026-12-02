# Story mode and mission catalog

## Ghore Pherar Golpo (ঘরে ফেরার গল্প, "the story of coming home")

A young Kolkata native returns from abroad a week before Durga Puja. Sixteen chapters, one mission
each (`story-<chapterId>`), chained with `requires`, every one with `chapter` set and a Thakuma
letter (`chapterLetter(chapterId)`, unlock with `letters.unlock(chapterId)` on completion).
No violence. All Bengali is unreviewed by a native speaker.

| # | chapter | beats |
|---|---------|-------|
| 1 | arrival | Dada at Sealdah, home near Gariahat, meet Thakuma and Pishi |
| 2 | mishti | taste at 3 sweet shops, choose Thakuma's sandesh (`choice:mishti:sandesh`) |
| 3 | new-clothes | New Market, haggle mini-game, buy saree and panjabi |
| 4 | invitations | four relatives, four cards |
| 5 | idol | Kumartuli idol to the pandal, `fragile:broken` fails |
| 6 | adda | Coffee House, friend, cha, fish fry, dwell |
| 7 | rooftop | night (20:00) on the roof |
| 8 | bijoya | Dashami round: Kalighat, neighbours near Nakhoda Mosque, Jorasanko |
| 9 | tram | conductor, ride to College Street |
| 10 | ferry | Princep Ghat to Howrah |
| 11 | book-fair | collect 4 books near Nandan, bookseller |
| 12 | rain | chai stall shelter, telebhaja |
| 13 | winter | Eco Park, nolen gur ice cream, kite |
| 14 | chai | Cha-wala Kaku, cha-phuchka mini-game |
| 15 | farewell | goodbyes, Sealdah |
| 16 | homecoming | turn back, family dinner |

Code: `story/chapters.ts` (`CHAPTERS`, `chapterInfo`, `nextChapter`, `chapterLetter`,
`chapterOfMission`, `storyMissionId`), `story/story.ts` (`STORY_MISSIONS`, `STORY_HOME`,
`storyMission`), `story/storyNpcs.ts` (`STORY_NPCS`, `StoryNpcs`).

### Characters (`StoryNpcs`, not yet wired into the game)

`thakuma`, `pishi`, `taxi-dada`, `chawala-kaku`, `tram-conductor`, `college-friend`,
`idol-maker`, `bookseller`. `new StoryNpcs()` builds `CharacterModel` figures with name labels;
add `npcs.group` to the scene, call `update(dt)` per frame, `setChapter(id)` for per-chapter
visibility, `visible` as master toggle, `nearest(pos, radius)`, and `talkLines(id, chapterId?)`
which returns dialogue contexts (`chat-<speaker>`; the tram conductor has no chat lines yet, so the
generic `player-near-npc` is returned first).

## Mission catalog

`missions/catalog.ts` exports `EXTRA_MISSIONS` and `ALL_MISSIONS = [...MISSIONS,
...EXTRA_MISSIONS, ...STORY_MISSIONS]`. Mini-game missions complete through
`minigame:<id>:win` with ids from the MiniGame classes: `bus-conductor`, `carrom`, `cha-phuchka`,
`cricket`, `dhunuchi`, `football`, `haggle`, `hilsa`, `kite`, `ludo` (no chess exists).

## Game-event vocabulary (`missions/events.ts`)

The integrator calls `runner.fire(<string>)`; events count only while a mission is active, and
event steps already satisfied earlier in the same mission stay satisfied.

| helper | string | fire when |
|--------|--------|-----------|
| `photoEvent(id)` | `photo:<landmark-id>` | photo taken of a landmark |
| `ateEvent(id)` | `ate:<food-id>` | food eaten (ids in culture/food/foods.ts) |
| `stampEvent(n)` | `stamp:pandal-<n>` | pandal stamp n (1-5) collected |
| `minigameWinEvent(id)` | `minigame:<id>:win` | mini-game won |
| `metroArriveEvent(id)` | `metro:arrive:<station-id>` | train arrives (metroData ids) |
| `ferryArriveEvent(p)` | `ferry:arrive:<place>` | `howrah`, `princep-ghat`, `mullick-ghat` |
| `visitEvent(id)` | `visit:<landmark-id>` | optional landmark visit |
| `talkEvent(npc)` | `talk:<npc-id>` | dialogue with a story character done |
| `deliveredEvent(w)` | `delivered:<what>` | `idol`, `flowers`, `sweets`, `invitation-1..4` |
| `boughtEvent(i)` | `bought:<item>` | `saree`, `panjabi` |
| `choiceEvent(t, o)` | `choice:<topic>:<option>` | story choice (`choice:mishti:sandesh`) |
| `tramEvent(w)` | `tram:board`, `tram:ticket`, `tram:alight` | tram ride and conductor |
| `busFareEvent()` | `bus:fare` | bus fare collected |
| `FRAGILE_BROKEN` | `fragile:broken` | fragile cargo hit (fails idol missions) |

`isKnownEvent(str)` validates a string against these shapes.
