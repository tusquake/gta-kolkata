# Decisions

One line each: decision, then why.

- Bundled font is Noto Sans Bengali via `@fontsource/noto-sans-bengali` (SIL OFL) | open licence, easy Vite bundling, covers Bengali + Latin.
- Landmark map is a stylised, compressed Kolkata (about 880 x 880 units) with approximate relative positions | the full 45-landmark list does not fit at real scale.
- Landmarks are built by two parallel workstreams (A heritage/religious, B civic/culture/nature) that each own a site registry file | avoids merge conflicts on shared files.
- Music is synthesised (original compositions); user-supplied files in `assets/audio/music/` override it via a manifest | no licensed recordings can be bundled.
- Mission steps gain an `event` kind completed by string events fired by game systems | decouples missions from mini-games, photo mode, food and similar systems.
- Traffic vehicles can be borrowed by standing in front of them and pressing F; the driver steps out | answers "stop a car and get into it" without any violence.
- Two-wheelers lock pitch/roll in Rapier and lean only visually | stable arcade riding without a custom balance controller.
- Playwright runs from the official Playwright image in an opt-in compose profile `e2e` | keeps Chromium out of the normal dev images.
- Metro is a stylised underground network (8 stations, one under-river link) with a cab-view ride used as fast travel | the real network is far larger and a free-roam train would need a separate controller.
- Photo mode saves a framed PNG and decides `photo:<landmark>` by angle and distance to the lens | cheap and works with every landmark site.
- Customising a vehicle charges the paint-shop prices and applies to every vehicle of that type (saved in localStorage) | unowned stand vehicles can still be styled; buying types uses the Garage logic.
- Vehicle purchase prices (tens of thousands of rupees) are far above mission rewards | owning is optional; every type is free at its taxi stand. Rebalance later by ear.
- Panels use the keys K phrasebook, L letters, O codex, J achievements, B shop, U settings, Y garage, C photo, X talk, Q eat, E mission/interact, F vehicle/metro, N radio, H horn | one key per feature, shown in the pause menu.
- The pause menu opens when mouse capture is lost; panels set `suppressAutoShow` so opening a panel does not also open the menu | otherwise every panel would stack on the pause menu.
- Mini-games run in a DOM overlay with the world paused | keeps their logic independent of the 3D scene.
