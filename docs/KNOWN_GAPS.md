# Known gaps (honest list)

- Real-GPU frame rates are unmeasured; all speed numbers come from software-rendered headless Chromium.
- Bengali text has not been reviewed by a native speaker; every dialogue line has `reviewed: false`.
- Touch controls have not been tried on a real device.
- The synthesised music is original but simple; it is not a substitute for recorded songs.
- Geography is stylised and compressed, not to scale.
- GitHub Actions has never run.
- Hindi lines (about 280) and the generated Hindi variants are unreviewed by a native speaker.
- Combat: the bamboo lathi pickup is not built; health and wanted stars are not saved; goons and
  knockback were not seen in a live run, only unit-tested.
- Story arc 2: chase missions all start from the single Park Street auto; the active protagonist
  is not saved across reloads.
- Cheat mode needs the backtick key first; some codes (PUJOPUJO, GHURIPOTANG) depend on events and
  calendar hooks that were only checked lightly.
- Browser checks ran at about 1 fps in the software-rendered preview, so effects (fireworks, new
  crowds) are verified for logic, not smoothness.
- Round 1 of ROADMAP_100 (24 features) was unit-tested and spot-checked in a slow software-rendered
  browser. Not seen live: lightning and thunder, puddles, mist, fireworks, the race ghost, postcard
  meshes, gamepad input, key rebinding. Fuel level, damage and wanted stars are not saved.
- Shop hours tint the shared shop material rather than closing individual shops (no shutter model).
- Reputation never decays; "help" deeds are not triggered anywhere yet.
- Phone, gigs and properties text is Bengali and English only (no Hindi yet).
- Round 2 (24 more features) is unit-tested; only parts were seen live (Guide panel, mission log
  sections, lathi pickup, dodge, queues). Not seen live: road users, kids, errands, the Bisarjan
  figures, fair, quizzes, speed-camera fines, parking, headlights, cockpit camera, PWA install.
- There are no bus stops in the world, so no bus-stop queues; the fair uses the Victoria lawn.
- Bonds, medals, hidden-mission progress, fines and bays are not in the save slots, only in
  `gta-kolkata:*` local storage. Paying fines is only at the booth ring, not via the phone.
- The service-worker install and update flow needs a manual check on a deployed build.
- Round 3 (24 realism features) is unit-tested; not heard or seen live: all new audio, cows, balcony
  people, hawker calls, busker tunes, skid marks, damage looks, police signals, the tow truck.
- Tow truck drives straight lines (through buildings) and the pump charges for fuel after a tow;
  one tailor booth sits partly in the road; washing lines are not anchored to facades; no splash
  sound for flooded streets; walking on foot through floods is not slowed.
- CI note: the workflow makes the checkout writable (chmod) so vitest can write its temp config.
