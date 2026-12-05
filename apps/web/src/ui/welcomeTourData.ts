/** The short "what can I do here?" tour for new players. Pure data and a tiny state machine. */

export interface TourSlide {
  id: string;
  icon: string;
  bengali: string;
  english: string;
  /** Three short lines of what you can do. */
  lines: string[];
  /** Controls to try, shown as key chips. */
  keys: string[];
}

export const TOUR_SLIDES: readonly TourSlide[] = [
  {
    id: 'welcome',
    icon: '🏙️',
    bengali: 'কলকাতায় স্বাগতম',
    english: 'Welcome to Kolkata',
    lines: [
      'An open-world city to explore on foot, by car, tram, ferry and Metro.',
      'Walk the streets, cross Howrah Bridge, visit Victoria Memorial and more than 40 landmarks.',
      'Follow the guide card at the top of the screen: it points you to the next thing to do.',
    ],
    keys: ['WASD move', 'Mouse look', 'Shift run', 'Space jump', 'I map'],
  },
  {
    id: 'travel',
    icon: '🚕',
    bengali: 'শহরে ঘোরো',
    english: 'Get around',
    lines: [
      'Drive taxis, autos, totos, bikes, rickshaws and buses, or ride the tram, Metro and ferry.',
      'Keep left, watch the lights and speed cameras, fill up at a pump, and park in the bays.',
      'Use the phone to quick-travel, take taxi and delivery gigs, or enter street races.',
    ],
    keys: ['F get in/out', 'H horn', '\\ camera', '2 phone'],
  },
  {
    id: 'fight',
    icon: '🥊',
    bengali: 'মারামারি ও আইন',
    english: 'Fights and the law',
    lines: [
      'Punch, kick, swing a bamboo lathi, block and dodge. It is cartoon-style: no blood, no guns.',
      'Crimes build a 0 to 5 star wanted level. Police chase, and you can be busted or knocked out.',
      'Pay a bail bondsman to clear your stars, and stay calm near places of worship.',
    ],
    keys: ['. or click punch', ', kick', '; block', "' dodge"],
  },
  {
    id: 'story',
    icon: '📖',
    bengali: 'গল্প ও মিশন',
    english: 'Stories and missions',
    lines: [
      'Two story arcs: "Ghore Pherar Golpo", and "Raater Shohor" with Rudra and Mithu.',
      'Open the mission log to see everything, track a waypoint, earn medals and replay missions.',
      'Hidden missions show as ??? until you find them. Friends grow closer as you talk and give gifts.',
    ],
    keys: ['1 mission log', 'E start mission', 'X talk', '6 gift'],
  },
  {
    id: 'culture',
    icon: '🪔',
    bengali: 'সংস্কৃতি ও উৎসব',
    english: 'Culture and festivals',
    lines: [
      'Walk into Durga Puja pandals, join Puja night and the Bisarjan procession.',
      'Taste street food quests, take phrasebook quizzes, and follow the history trail.',
      'Take postcard photos and share a link to your favourite spot at any time of day.',
    ],
    keys: ['5 Kolkata Guide', 'C photo mode', 'Q eat', '7 share'],
  },
  {
    id: 'grow',
    icon: '⭐',
    bengali: 'উপার্জন ও উন্নতি',
    english: 'Earn and grow',
    lines: [
      'Gain XP and levels, build reputation in each neighbourhood, and keep a daily streak.',
      'Find 50 hidden postcards, buy a flat or a tea stall, and win street-race medals.',
      'Skills improve with use: driving, stamina and strength.',
    ],
    keys: ['3 stats', 'Tab expand HUD'],
  },
  {
    id: 'yours',
    icon: '🎛️',
    bengali: 'নিজের মতো করে',
    english: 'Make it yours',
    lines: [
      'Switch conversations between Bengali and Hindi, and the interface language too.',
      'Rebind keys, use a gamepad, pick a save slot, or turn on sound captions.',
      'Just for fun: press ` and type a cheat code. The list is in Settings.',
    ],
    keys: ['U settings', 'P pause menu', 'F3 diagnostics'],
  },
  {
    id: 'ready',
    icon: '🚀',
    bengali: 'তৈরি তো?',
    english: 'Ready?',
    lines: [
      'Press Play, click the screen to look around, and follow the glowing arrow.',
      'You can reopen this tour any time from the title screen: "How to play".',
      'Have fun exploring. Your progress saves in your own browser.',
    ],
    keys: ['Click to start'],
  },
];

/** Which slide the tour is on, with bounds and a "finished" flag. */
export class TourState {
  index = 0;

  constructor(readonly count: number = TOUR_SLIDES.length) {}

  get isFirst(): boolean {
    return this.index === 0;
  }

  get isLast(): boolean {
    return this.index === this.count - 1;
  }

  next(): boolean {
    if (this.isLast) return false;
    this.index++;
    return true;
  }

  prev(): void {
    if (this.index > 0) this.index--;
  }

  reset(): void {
    this.index = 0;
  }
}

const KEY = 'gta-kolkata:welcome-seen';

export function hasSeenTour(store: { getItem(k: string): string | null } | null): boolean {
  try {
    return store?.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function markTourSeen(store: { setItem(k: string, v: string): void } | null): void {
  try {
    store?.setItem(KEY, '1');
  } catch {
    /* storage blocked: the tour just shows again next time */
  }
}
