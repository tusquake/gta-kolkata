// English dictionary. This is the fallback for every other language, so every key lives here.
// Placeholders use {name}. Other engineers: add new keys here first, then in bn.ts.
export const en = {
  // common
  'common.close': 'Close',
  'common.back': 'Back',
  'common.ok': 'OK',
  'common.yes': 'Yes',
  'common.no': 'No',
  'common.on': 'On',
  'common.off': 'Off',
  'common.language': 'Language',
  'common.search': 'Search',
  'common.locked': 'Locked',
  'common.new': 'New!',
  'common.loading': 'Loading Kolkata…',

  // HUD
  'hud.chaos': 'Chaos',
  'hud.police': 'Friendly police are chasing you!',
  'hud.speed': '{kmh} km/h',
  'hud.prompt.startMission': 'E  start mission: {title}',
  'hud.prompt.stopCar': 'Stand in its way to stop it, then press F',

  // toasts
  'toast.standInWay': 'Stand in its way so it stops first',
  'toast.welcomeBack': 'Welcome back!',
  'toast.savedLoaded': 'Saved game loaded ({source})',
  'toast.checkpoint': 'Checkpoint!',
  'toast.missionComplete': 'Mission complete!',
  'toast.missionCompleteSub': '{title}: +₹{reward}',
  'toast.missionFailed': 'Mission failed',
  'toast.missionFailedSub': '{title}: {reason}',
  'toast.policeChase': 'Friendly police chase!',
  'toast.policeChaseSub': 'Lose them - or stay still and get a (small) fine',
  'toast.busted': 'Busted!',
  'toast.bustedSub': 'The officers wag a finger. Fine: ₹{fine}',
  'toast.lostThem': 'You lost them!',
  'toast.lostThemSub': 'Bonus: ₹{bonus} for clean getaway driving',
  'toast.slow': 'Running slowly',
  'toast.slowSub': 'Quality lowered to {quality}. Press G to change it.',

  // chaos reasons
  'chaos.borrowedCar': 'borrowed a car',
  'chaos.redLight': 'red light',

  // menu
  'menu.title': 'GTA Kolkata',
  'menu.tagline': 'An original open-world adventure in a stylised Kolkata',
  'menu.controls':
    'WASD move · Shift run · Space jump / handbrake · F enter or leave a vehicle · E start a mission · H horn · mouse look · . or click punch · , kick · Shift+. heavy swing',
  'menu.play': 'Play / Resume',
  'menu.save': 'Save',
  'menu.load': 'Load',
  'menu.quality': 'Quality',
  'menu.weather': 'Weather',
  'menu.sound': 'Sound',
  'menu.scores': 'Scores',
  'menu.saved': 'Saved (server + this browser)',
  'menu.savedLocal': 'Saved in this browser (server offline)',
  'menu.saveFailed': 'Could not save',
  'menu.noScores': 'No scores yet (or the server is offline)',
  'menu.noSave': 'No saved game found',
  'menu.loadedFrom': 'Loaded from {where}',
  'menu.where.server': 'server',
  'menu.where.browser': 'this browser',
  'controls.help': 'WASD move · F get in/out · E mission · I map · H horn · N music · P menu',

  // objectives and mission text
  'objective.timeUp': 'Time ran out',
  'objective.event': 'Event: {event}',
  'objective.taxi.getIn': 'Get in the taxi',
  'objective.taxi.pickup': 'Pick up the passenger on Park Street',
  'objective.taxi.wait': 'Wait while the passenger boards',
  'objective.taxi.drop': 'Drop the passenger at Victoria Memorial',
  'objective.taxi.next': 'Next fare: take them to Science City',
  'objective.howrah.cp1': 'Checkpoint 1: head for the bridge',
  'objective.howrah.cp2': 'Checkpoint 2: east tower',
  'objective.howrah.cp3': 'Checkpoint 3: mid-span',
  'objective.howrah.cp4': 'Checkpoint 4: west tower',
  'objective.howrah.cp5': 'Finish: Howrah side!',
  'objective.postcards': 'Collect the postcards at all six landmarks',
  'objective.auto.go': 'Get to Park Street',
  'objective.auto.chase': 'Catch the runaway auto - stay close!',
  'objective.puja.pandal': 'Visit the Durga Puja pandal',
  'objective.puja.prasad': 'Collect the prasad offerings around the plaza',
  'objective.puja.dhunuchi': 'Join the dhunuchi dance: stand in the glowing circle',
  'mission.taxi-delivery.blurb':
    'Pick up passengers in a taxi and get them to their destination on time.',
  'mission.howrah-race.blurb':
    'Race across Howrah Bridge through every checkpoint before time runs out.',
  'mission.landmark-collect.blurb':
    'Collect the postcards waiting at six landmarks. Walk, run or drive.',
  'mission.runaway-auto.blurb':
    'An auto-rickshaw has rolled away down Park Street. Catch up and stay beside it!',
  'mission.durga-puja-night.blurb':
    'Join the festival: visit the pandal, gather prasad and dance with the dhunuchi.',

  // settings
  'settings.title': 'Settings',
  'settings.language': 'Language',
  'settings.language.bn': 'বাংলা',
  'settings.language.en': 'English',
  'settings.language.hi': 'हिन्दी',
  'settings.conversation': 'Conversation language',
  'settings.numerals': 'Bengali numerals',
  'settings.volume': 'Volume',
  'settings.music': 'Music',
  'settings.sfx': 'Sound effects',
  'settings.quality': 'Graphics quality',
  'settings.subtitles': 'Subtitles',
  'settings.showRomanised': 'Show romanised Bengali',
  'settings.showTranslation': 'Show English meaning',
  'settings.resetProgress': 'Reset progress',

  // codex
  'codex.title': 'Kolkata Codex',
  'codex.landmarks': 'Landmarks',
  'codex.phrases': 'Kothar Khata',
  'codex.letters': "Thakuma's Chithi",
  'codex.discovered': '{found} of {total} found',
  'codex.undiscovered': '???',
  'codex.empty': 'Nothing here yet',

  // shop
  'shop.title': 'Shop',
  'shop.buy': 'Buy',
  'shop.price': 'Price: {price}',
  'shop.owned': 'Owned',
  'shop.notEnough': 'Not enough money',
  'shop.purchased': 'Purchased {item}!',
  'shop.balance': 'Wallet: {amount}',

  // photo mode
  'photo.title': 'Photo mode',
  'photo.take': 'Take photo',
  'photo.saved': 'Photo saved',
  'photo.hideHud': 'Hide interface',
  'photo.filter': 'Filter',
  'photo.exit': 'Exit photo mode',
  'photo.hint': 'Move the camera, then press the shutter',

  // achievements
  'ach.title': 'Achievements',
  'ach.unlocked': 'Achievement unlocked: {name}',
  'ach.locked': 'Locked',
  'ach.progress': '{done} / {total}',

  // accessibility
  'access.title': 'Accessibility',
  'access.reduceMotion': 'Reduce motion',
  'access.highContrast': 'High contrast',
  'access.largeText': 'Large text',
  'access.colourblind': 'Colour-blind friendly colours',
  'access.subtitleSize': 'Subtitle size',
  'access.screenReader': 'Screen reader hints',
  'access.holdToggle': 'Toggle instead of hold',
} as const;

export type TranslationKey = keyof typeof en;
