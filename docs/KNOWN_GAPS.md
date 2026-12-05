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
