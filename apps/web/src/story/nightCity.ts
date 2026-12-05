import type { Look } from '../characters/characterModel';
import { registerMissionName } from '../i18n/missionNames';
import { gather, go, happen, ring, stay, wait } from '../missions/build';
import {
  ateEvent,
  choiceEvent,
  deliveredEvent,
  minigameWinEvent,
  photoEvent,
  talkEvent,
} from '../missions/events';
import type { MissionDef, MissionStatus, Step } from '../missions/runner';
import { plazaOf, type Pos } from '../missions/sites';
import type { ProtagonistId } from './protagonists';

/**
 * "Raater Shohor" (রাতের শহর, Night City): arc 2, a duo crime-drama in the tone of this game.
 * Two original protagonists (Rudra the Howrah taxi driver, Mithu the fixer) take turns across 14
 * missions in 4 chapters: a parcel, a fake antique, a forged-pass ring and a tram-depot job.
 * Cartoon-scale crime only: no violence, no weapons, no places of worship. Bengali has not been
 * reviewed by a native speaker.
 */

export const NIGHT_ARC_ID = 'raater-shohor';
/** The arc unlocks once chapter 2 of "Ghore Pherar Golpo" (the sweets chapter) is done. */
export const NIGHT_GATE_MISSION = 'story-mishti';
export const NIGHT_ACHIEVEMENT_ID = 'raater-shohor-complete';

export const NIGHT_TITLE = {
  bengali: 'রাতের শহর',
  romanised: 'Raater Shohor',
  english: 'Night City',
};

export interface NightChapter {
  id: string;
  bengali: string;
  romanised: string;
  english: string;
  blurb: string;
}

export const NIGHT_CHAPTERS: readonly NightChapter[] = [
  {
    id: 'raat-nameh',
    bengali: 'রাত নামে',
    romanised: 'Raat nameh',
    english: 'Night Falls',
    blurb: 'Two strangers, one taxi and a parcel that must not be late.',
  },
  {
    id: 'nakli-jinish',
    bengali: 'নকল জিনিস',
    romanised: 'Nakol jinish',
    english: 'The Fake Antique',
    blurb: 'A "Nawabi" hookah that is older than the shop selling it, but not by much.',
  },
  {
    id: 'tikit-chakkar',
    bengali: 'টিকিট চক্কর',
    romanised: 'Tikit chakkor',
    english: 'The Ticket Ring',
    blurb: 'Film-fest passes are being forged. Someone prints them in a very tidy lane.',
  },
  {
    id: 'depot-raat',
    bengali: 'ডিপোর রাত',
    romanised: 'Depor raat',
    english: 'The Depot Job',
    blurb: 'One night, one tram depot, four ledgers and a sunrise at the ghat.',
  },
];

export const nightChapterInfo = (id: string): NightChapter | null =>
  NIGHT_CHAPTERS.find((c) => c.id === id) ?? null;

// ---- the cast -----------------------------------------------------------------------------------

export interface NightNpcDef {
  id: string;
  bengali: string;
  english: string;
  role: string;
  speaker: string;
  kurta: number;
  skin: number;
  trousers: number;
  home: Pos;
  yaw: number;
  look: Partial<Look>;
  /** Night chapters in which this character is in the city. */
  chapters: readonly string[];
}

/** Where each new character stands (also used as mission waypoints). */
const SPOT = {
  bhola: plazaOf('howrah-station', -10, 6),
  munni: plazaOf('tangra-chinatown', 6, 4),
  lahiri: plazaOf('hogg-market', -26, 6),
  montu: plazaOf('nandan', 8, 6),
  depot: plazaOf('shyambazar-crossing', -22, 6),
  haldar: plazaOf('writers-building', -12, 6),
  shyamal: plazaOf('academy-of-fine-arts', 0, 6),
} as const;

export const NIGHT_NPCS: readonly NightNpcDef[] = [
  {
    id: 'bhola',
    bengali: 'ভোলাদা মিস্ত্রি',
    english: 'Bhola-da the Mechanic',
    role: 'Taxi mechanic and gossip',
    speaker: 'bhola',
    kurta: 0x4a5d7a,
    skin: 0x7a4e30,
    trousers: 0x2b2b33,
    home: SPOT.bhola,
    yaw: 0.3,
    look: { style: 'shirt', hair: 'bald', beard: false, build: 1.15, accent: 0xd9a441 },
    chapters: ['raat-nameh', 'depot-raat'],
  },
  {
    id: 'munni-didi',
    bengali: 'মুন্নি দিদি',
    english: 'Munni Didi',
    role: 'Street-food seller who hears everything',
    speaker: 'munni-didi',
    kurta: 0xc4162a,
    skin: 0xb87c52,
    trousers: 0xc4162a,
    home: SPOT.munni,
    yaw: -0.3,
    look: {
      style: 'saree',
      top: 0xc4162a,
      accent: 0xf4efe0,
      hair: 'bun',
      female: true,
      height: 0.93,
      accessory: 'tiffin',
    },
    chapters: ['raat-nameh', 'tikit-chakkar'],
  },
  {
    id: 'lahiri-babu',
    bengali: 'লাহিড়ীবাবু',
    english: 'Lahiri-babu the Antique Dealer',
    role: 'Antique dealer with very new antiques',
    speaker: 'lahiri-babu',
    kurta: 0xe8e2d0,
    skin: 0xd4a574,
    trousers: 0xf0ebdd,
    home: SPOT.lahiri,
    yaw: 0.6,
    look: {
      style: 'dhuti',
      top: 0xe8e2d0,
      accent: 0x6a4c93,
      hair: 'topi',
      hairColor: 0x8a8a8a,
      beard: true,
      height: 0.96,
    },
    chapters: ['nakli-jinish'],
  },
  {
    id: 'montu',
    bengali: 'মন্টু দালাল',
    english: 'Montu the Tout',
    role: 'Ticket tout with a big smile',
    speaker: 'montu',
    kurta: 0x2e7d32,
    skin: 0xb87c52,
    trousers: 0x3a4660,
    home: SPOT.montu,
    yaw: -0.4,
    look: { style: 'tshirt', hair: 'cap', beard: false, height: 0.98, accent: 0xe65100 },
    chapters: ['nakli-jinish', 'tikit-chakkar'],
  },
  {
    id: 'depot-babu',
    bengali: 'ডিপোবাবু',
    english: 'Depot-babu the Clerk',
    role: 'Tram depot clerk, keeper of ledgers',
    speaker: 'depot-babu',
    kurta: 0x3a5f9e,
    skin: 0xc99568,
    trousers: 0x2b2b33,
    home: SPOT.depot,
    yaw: 0.2,
    look: { style: 'shirt', hair: 'short', hairColor: 0x8a8a8a, beard: false, accessory: 'bag' },
    chapters: ['depot-raat'],
  },
  {
    id: 'daroga-haldar',
    bengali: 'দারোগা হালদার',
    english: 'Daroga Haldar',
    role: 'A kindly, always-late police inspector',
    speaker: 'daroga-haldar',
    kurta: 0x6b5a45,
    skin: 0x9c6540,
    trousers: 0x6b5a45,
    home: SPOT.haldar,
    yaw: -0.2,
    look: { style: 'uniform', hair: 'short', beard: true, build: 1.2, height: 1.02 },
    chapters: ['tikit-chakkar', 'depot-raat'],
  },
  {
    id: 'shyamal-babu',
    bengali: 'শ্যামল দত্ত',
    english: 'Shyamal Dutta',
    role: 'Cinema-hall owner behind the forged passes',
    speaker: 'shyamal-babu',
    kurta: 0x5a2a6b,
    skin: 0xd4a574,
    trousers: 0x2b2b33,
    home: SPOT.shyamal,
    yaw: 0.1,
    look: {
      style: 'kurta',
      top: 0x5a2a6b,
      accent: 0xe0a31a,
      hair: 'short',
      beard: false,
      build: 1.1,
    },
    chapters: ['tikit-chakkar', 'depot-raat'],
  },
];

export const NIGHT_NPC_IDS = NIGHT_NPCS.map((n) => n.id);

// ---- missions -----------------------------------------------------------------------------------

interface Spec {
  slug: string;
  chapter: string;
  who: ProtagonistId;
  bn: string;
  rom: string;
  en: string;
  blurb: string;
  reward: number;
  start: Pos;
  steps: Step[];
  extra?: Partial<MissionDef>;
}

const ch = {
  one: 'raat-nameh',
  two: 'nakli-jinish',
  three: 'tikit-chakkar',
  four: 'depot-raat',
};

const park = { x: 100, z: 190 };
const queue = plazaOf('academy-of-fine-arts', 0, 12);
const depotGate = plazaOf('shyambazar-crossing', 4, 12);
const talkTo = (id: string, bn?: string): Step[] => {
  const n = NIGHT_NPCS.find((x) => x.id === id)!;
  return [
    go(`to-${id}`, `Find ${n.english}`, n.home, { r: 8 }),
    happen(`talk-${id}`, `Talk to ${n.english}`, talkEvent(id), { bn }),
  ];
};

const SPECS: Spec[] = [
  // ---- chapter 1: Night Falls -----------------------------------------------------------------
  {
    slug: 'last-fare',
    chapter: ch.one,
    who: 'rudra',
    bn: 'শেষ ভাড়া',
    rom: 'Shesh bhara',
    en: 'The Last Fare',
    blurb:
      'Rudra is closing up at Howrah when Bhola-da waves him over: one more passenger is waiting at the Coffee House.',
    reward: 300,
    start: SPOT.bhola,
    steps: [
      ...talkTo('bhola', 'ভোলাদার সঙ্গে কথা বলুন'),
      go('coffee', 'Pick up the passenger at the Coffee House', plazaOf('coffee-house'), {
        r: 12,
      }),
      stay('cha', 'Wait while she finishes her cha', plazaOf('coffee-house'), 4, { r: 12 }),
      go('tangra', "Drop her at Munni Didi's stall in Tangra", SPOT.munni, { r: 10 }),
      happen('munni', 'Say hello to Munni Didi', talkEvent('munni-didi')),
    ],
  },
  {
    slug: 'fest-crew',
    chapter: ch.one,
    who: 'mithu',
    bn: 'ফেস্টের পুরনো দল',
    rom: 'Fester purono dol',
    en: 'Fest Crew Reunion',
    blurb:
      'Mithu used to run the college fest. A pile of old posters hides a clue about who is selling fake passes.',
    reward: 350,
    start: plazaOf('coffee-house', -22, 10),
    steps: [
      gather(
        'posters',
        'Find the four old fest posters around the Coffee House',
        ring(plazaOf('coffee-house'), 18, 4, 0.5),
        { bn: 'চারটি পুরনো পোস্টার খুঁজুন', radius: 4 },
      ),
      go('tangra', 'Ask Munni Didi who has been printing posters', SPOT.munni, { r: 10 }),
      happen('munni', 'Listen to Munni Didi', talkEvent('munni-didi')),
    ],
    extra: { setHour: 21 },
  },
  {
    slug: 'parcel-midnight',
    chapter: ch.one,
    who: 'rudra',
    bn: 'মাঝরাতের আগে পার্সেল',
    rom: 'Majhrater age parcel',
    en: 'Parcel Before Midnight',
    blurb: "A sealed parcel must reach Writers' Building before the clock strikes twelve.",
    reward: 400,
    start: SPOT.bhola,
    steps: [
      ...talkTo('bhola'),
      go('writers', "Take the parcel to Writers' Building", plazaOf('writers-building'), { r: 10 }),
      happen('hand', 'Hand the parcel over', deliveredEvent('parcel'), { bn: 'পার্সেল দিন' }),
    ],
    extra: { timeLimit: 150, setHour: 22.5 },
  },
  // ---- chapter 2: The Fake Antique ------------------------------------------------------------
  {
    slug: 'old-hookah',
    chapter: ch.two,
    who: 'mithu',
    bn: 'এক খুব পুরনো হুঁকো',
    rom: 'Ek khub purono huqo',
    en: 'A Very Old Hookah',
    blurb:
      'Lahiri-babu swears his hookah belonged to a nawab. Mithu has her doubts and a good bargaining voice.',
    reward: 450,
    start: plazaOf('coffee-house', -22, 10),
    steps: [
      ...talkTo('lahiri-babu', 'লাহিড়ীবাবুর সঙ্গে কথা বলুন'),
      happen('haggle', 'Bargain him down (daam-dor!)', minigameWinEvent('haggle'), {
        bn: 'দরাদরি করুন',
      }),
      stay('stamp', "Study the maker's stamp under the lamp", SPOT.lahiri, 5, { r: 8 }),
    ],
  },
  {
    slug: 'wrong-passenger',
    chapter: ch.two,
    who: 'rudra',
    bn: 'ভুল যাত্রী',
    rom: 'Bhul jatri',
    en: 'The Wrong Passenger',
    blurb:
      "A courier hopped into an auto with Lahiri-babu's crate. Rudra follows, nice and casual.",
    reward: 500,
    start: plazaOf('sealdah-station', 6, 8),
    steps: [
      go('park', 'Get to Park Street', park, { r: 12 }),
      {
        id: 'tail',
        text: "Tail the courier's auto: stay close but not too close!",
        textBn: 'অটোর পিছনে থাকুন',
        kind: 'chase',
        seconds: 4,
      },
      go('museum', 'Follow it to the Indian Museum', plazaOf('indian-museum'), { r: 14 }),
    ],
    extra: { timeLimit: 140 },
  },
  {
    slug: 'dust-and-clues',
    chapter: ch.two,
    who: 'mithu',
    bn: 'ধুলো আর সূত্র',
    rom: 'Dhulo ar sutro',
    en: 'Dust and Clues',
    blurb:
      'The crate was left near the museum. Five scraps of straw and a photograph tell the story.',
    reward: 550,
    start: plazaOf('coffee-house', -22, 10),
    steps: [
      go('museum', 'Go to the Indian Museum', plazaOf('indian-museum'), { r: 12 }),
      gather(
        'straw',
        'Collect the five scraps of packing straw',
        ring(plazaOf('indian-museum'), 16, 5, 0.3),
        { bn: 'পাঁচটি খড়ের টুকরো', radius: 4 },
      ),
      happen(
        'photo',
        "Photograph the crate's label (C for photo mode)",
        photoEvent('indian-museum'),
        {
          bn: 'লেবেলের ছবি তুলুন',
        },
      ),
      ...talkTo('montu'),
    ],
  },
  {
    slug: 'midnight-swap',
    chapter: ch.two,
    who: 'rudra',
    bn: 'মাঝরাতের অদলবদল',
    rom: 'Majhrater odolbodol',
    en: 'Swap at Midnight',
    blurb: "Swap the fake hookah for the dealer's cash box at Princep Ghat, then get away clean.",
    reward: 650,
    start: SPOT.montu,
    steps: [
      go('ghat', 'Drive to Princep Ghat (any taxi will do)', plazaOf('princep-ghat'), {
        r: 12,
        vehicle: 'taxi',
      }),
      stay('wait', 'Wait for the dealer by the water', plazaOf('princep-ghat'), 6, { r: 12 }),
      happen('swap', 'Make the swap', deliveredEvent('fake-hookah'), { bn: 'অদলবদল করুন' }),
      go('home', 'Slip back to Howrah', plazaOf('howrah-station', 22, 10), { r: 14 }),
    ],
    extra: { timeLimit: 200, setHour: 23.5 },
  },
  // ---- chapter 3: The Ticket Ring -------------------------------------------------------------
  {
    slug: 'passes-nandan',
    chapter: ch.three,
    who: 'mithu',
    bn: 'নন্দনের পাস',
    rom: 'Nandoner pass',
    en: 'Passes at Nandan',
    blurb: 'Montu offers Mithu a "special" bundle of film-fest passes. Time to play along.',
    reward: 700,
    start: plazaOf('coffee-house', -22, 10),
    steps: [
      ...talkTo('montu'),
      happen('play', 'Play along with his offer', choiceEvent('raater-shohor', 'play-along'), {
        bn: 'তার কথায় তাল দিন',
      }),
      gather(
        'passes',
        'Pick up the three sample passes he dropped',
        ring(plazaOf('nandan'), 14, 3, 1),
        { radius: 4 },
      ),
    ],
  },
  {
    slug: 'printers-lane',
    chapter: ch.three,
    who: 'rudra',
    bn: 'ছাপাখানার গলি',
    rom: 'Chhapakhanar goli',
    en: "Printer's Lane",
    blurb:
      'The passes come from a tiny press in Kumartuli. Rudra sits in his taxi and looks bored.',
    reward: 750,
    start: SPOT.bhola,
    steps: [
      go('lane', 'Drive to the lane in Kumartuli', plazaOf('kumartuli'), { r: 12 }),
      happen('cha', 'Sip a bhar of cha to look casual', ateEvent('cha-bhar')),
      stay('watch', 'Watch the printing shop door', plazaOf('kumartuli'), 8, { r: 12 }),
      go(
        'academy',
        'Follow the delivery boy to the Academy of Fine Arts',
        plazaOf('academy-of-fine-arts'),
        {
          r: 12,
        },
      ),
    ],
    extra: { timeLimit: 180 },
  },
  {
    slug: 'the-queue',
    chapter: ch.three,
    who: 'mithu',
    bn: 'লাইনে দাঁড়িয়ে',
    rom: 'Laine darie',
    en: 'The Queue',
    blurb: 'Mithu joins the festival queue to see who is checking the forged passes at the door.',
    reward: 800,
    start: plazaOf('coffee-house', -22, 10),
    steps: [
      go('queue', 'Join the queue at the Academy', queue, { r: 8 }),
      stay('stand', 'Stand in the queue and keep your eyes open', queue, 12, { r: 8 }),
      happen('fuchka', 'Buy some fuchka so nobody suspects you', ateEvent('fuchka')),
      ...talkTo('shyamal-babu'),
    ],
  },
  {
    slug: 'haldar-heels',
    chapter: ch.three,
    who: 'rudra',
    bn: 'হালদারের নজরে',
    rom: 'Haldarer nojore',
    en: 'Haldar on the Heels',
    blurb:
      'Daroga Haldar has noticed a taxi that keeps turning up. Rudra tails the courier once more and explains, at speed.',
    reward: 850,
    start: plazaOf('academy-of-fine-arts', 22, 10),
    steps: [
      go('park', 'Head for Park Street', park, { r: 12 }),
      {
        id: 'lose',
        text: "Shadow the courier's auto again: Haldar is two blocks behind you",
        textBn: 'অটোর পিছনে থাকুন',
        kind: 'chase',
        seconds: 5,
      },
      ...talkTo('daroga-haldar', 'দারোগার সঙ্গে কথা বলুন'),
    ],
    extra: { timeLimit: 160 },
  },
  // ---- chapter 4: The Depot Job ---------------------------------------------------------------
  {
    slug: 'casing-depot',
    chapter: ch.four,
    who: 'mithu',
    bn: 'ডিপো দেখে আসা',
    rom: 'Dipo dekhe asha',
    en: 'Casing the Depot',
    blurb:
      'The forged-pass ledgers are locked in the tram depot. Mithu has a plan and a tiffin box.',
    reward: 900,
    start: plazaOf('coffee-house', -22, 10),
    steps: [
      ...talkTo('depot-babu', 'ডিপোবাবুর সঙ্গে কথা বলুন'),
      stay('gate', "Watch the depot gate and learn the watchman's routine", depotGate, 8, {
        r: 10,
      }),
      go('back', 'Report back to Daroga Haldar', SPOT.haldar, { r: 10 }),
    ],
    extra: { setHour: 22 },
  },
  {
    slug: 'the-depot-job',
    chapter: ch.four,
    who: 'rudra',
    bn: 'ডিপোর কাজ',
    rom: 'Dipor kaj',
    en: 'The Depot Job',
    blurb:
      'While the watchman takes his chai break, Rudra collects four ledgers and slips out. No locks broken, just paperwork borrowed.',
    reward: 1000,
    start: plazaOf('shyambazar-crossing', 20, 8),
    steps: [
      go('gate', 'Creep up to the depot gate', depotGate, { r: 8 }),
      wait('chai', "Wait for the watchman's chai break", 5, 'চা-বিরতির জন্য অপেক্ষা করুন'),
      gather('ledgers', 'Collect the four ticket ledgers', ring(depotGate, 12, 4, 0.7), {
        bn: 'চারটি খাতা সংগ্রহ করুন',
        radius: 4,
      }),
      go('out', "Slip out to Writers' Building", plazaOf('writers-building'), { r: 10 }),
      ...talkTo('daroga-haldar').slice(1),
    ],
    extra: { timeLimit: 190, setHour: 1.5 },
  },
  {
    slug: 'sunrise-ghat',
    chapter: ch.four,
    who: 'mithu',
    bn: 'প্রিন্সেপ ঘাটে সূর্যোদয়',
    rom: 'Princep Ghate surjoday',
    en: 'Sunrise at Princep Ghat',
    blurb:
      'Shyamal-babu is invited to a "private screening" at the ghat. Mithu chooses how the night ends.',
    reward: 1500,
    start: SPOT.haldar,
    steps: [
      ...talkTo('shyamal-babu'),
      go('ghat', 'Walk to Princep Ghat with Shyamal-babu', plazaOf('princep-ghat'), { r: 12 }),
      stay('sunrise', 'Watch the sun come up over the Ganga', plazaOf('princep-ghat'), 10, {
        r: 12,
      }),
      happen(
        'choice',
        'Choose: hand over the ledgers fairly',
        choiceEvent(NIGHT_ARC_ID, 'fair-play'),
        {
          bn: 'খাতাগুলো ন্যায্যভাবে তুলে দিন',
        },
      ),
    ],
    extra: { setHour: 4.6 },
  },
];

export const nightMissionId = (slug: string): string => `night-${slug}`;

export const NIGHT_MISSIONS: MissionDef[] = SPECS.map((s, i) => {
  const prev = i === 0 ? NIGHT_GATE_MISSION : nightMissionId(SPECS[i - 1]!.slug);
  const def: MissionDef = {
    id: nightMissionId(s.slug),
    title: `${s.en} (Raater Shohor ${i + 1}/${SPECS.length})`,
    titleBn: s.bn,
    blurb: s.blurb,
    category: 'night-story',
    arc: NIGHT_ARC_ID,
    arcChapter: s.chapter,
    protagonist: s.who,
    requires: [prev],
    start: s.start,
    reward: s.reward,
    steps: s.steps,
    ...s.extra,
  };
  registerMissionName(def.id, { bengali: s.bn, romanised: s.rom, english: s.en });
  return def;
});

/** The mission whose completion finishes the arc. */
export const NIGHT_FINALE_ID = NIGHT_MISSIONS[NIGHT_MISSIONS.length - 1]!.id;

/** Night chapter whose characters should be in the city: the first unfinished one. */
export function currentNightChapter(status: (id: string) => MissionStatus): string | 'all' | null {
  for (const m of NIGHT_MISSIONS) {
    const s = status(m.id);
    if (s === 'active' || s === 'available' || s === 'failed') return m.arcChapter!;
    if (s === 'locked') return null;
  }
  return 'all';
}

/** Landmark ids used by the arc (tests check each exists). */
export const NIGHT_LANDMARK_IDS = [
  'howrah-station',
  'tangra-chinatown',
  'hogg-market',
  'nandan',
  'shyambazar-crossing',
  'writers-building',
  'academy-of-fine-arts',
  'coffee-house',
  'sealdah-station',
  'indian-museum',
  'princep-ghat',
  'kumartuli',
];
