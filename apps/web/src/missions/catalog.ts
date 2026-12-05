import { registerMissionName } from '../i18n/missionNames';
import { HIDDEN_MISSIONS } from '../story/hiddenMissions';
import { NIGHT_MISSIONS } from '../story/nightCity';
import { STORY_MISSIONS } from '../story/story';
import { gather, go, happen, ring } from './build';
import { MISSIONS } from './defs';
import {
  FRAGILE_BROKEN,
  ateEvent,
  deliveredEvent,
  ferryArriveEvent,
  metroArriveEvent,
  minigameWinEvent,
  photoEvent,
  stampEvent,
  tramEvent,
} from './events';
import type { MissionDef, Step } from './runner';
import { centreOf, nearOf, plazaOf } from './sites';

/**
 * Extra missions beyond the first five. Mini-game missions complete through
 * `minigame:<id>:win` events (ids from the MiniGame classes in minigames/). All of them are
 * available from the start except where `requires` says otherwise.
 */

/** Bengali name + romanisation for each extra mission (English comes from `title`). */
const NAMES: Record<string, [bengali: string, romanised: string]> = {
  'taxi-college-street': ['কলেজ স্ট্রিটের ভাড়া', 'College Streeter bhara'],
  'taxi-howrah-gariahat': ['হাওড়া থেকে গড়িয়াহাট', 'Howrah theke Gariahat'],
  'taxi-night-fare': ['রাতের ট্যাক্সি', 'Rater taxi'],
  'delivery-flowers': ['মল্লিক ঘাটের ফুল', 'Mullick Ghater phul'],
  'delivery-sweets': ['মিষ্টির প্যাকেট', 'Mishtir packet'],
  'delivery-fish': ['টাটকা মাছ', 'Tatka maachh'],
  'delivery-books': ['বইয়ের বোঝা', 'Boir bojha'],
  'tram-conductor': ['ট্রামের কন্ডাক্টর', 'Tramer conductor'],
  'metro-explorer': ['মেট্রো অভিযান', 'Metro obhijan'],
  'photo-tour': ['ছবি তোলার দিন', 'Chobi tolar din'],
  'food-trail': ['খাবারের পথ ধরে', 'Khabarer poth dhore'],
  'book-hunt': ['কলেজ স্ট্রিটে বইপাড়া', 'College Streete boipara'],
  'ferry-crossing': ['খেয়া পার', 'Kheya par'],
  'rickshaw-race': ['রিকশার দৌড়', 'Rickshar dour'],
  'mullick-ghat-flower-run': ['ফুল বাজারের ভোর', 'Phul bajarer bhor'],
  'kumartuli-idol-delivery': ['কুমারটুলির প্রতিমা', 'Kumartulir protima'],
  'pandal-parikrama': ['প্যান্ডেল পরিক্রমা', 'Pandal parikrama'],
  'kite-festival': ['বিশ্বকর্মা পুজোর ঘুড়ি', 'Bishwakarma pujor ghuri'],
  'maidan-football': ['ময়দানের ফুটবল', 'Moidaner football'],
  'maidan-cricket': ['ময়দানের ক্রিকেট', 'Moidaner cricket'],
  'carrom-club': ['ক্যারম ক্লাব', 'Carrom club'],
  'cha-phuchka-rush': ['চা আর ফুচকার ভিড়', 'Cha ar phuchkar bhir'],
  'haggle-daam-dor': ['দামদর', 'Daam-dor'],
  'bus-conductor-route': ['বাসের কন্ডাক্টর', 'Baser conductor'],
  'hilsa-market': ['ইলিশের বাজার', 'Ilisher bajar'],
  'adda-table-games': ['আড্ডার টেবিল খেলা', 'Addar table khela'],
  'dhunuchi-contest': ['ধুনুচি নাচের আসর', 'Dhunuchi nacher ashor'],
};

const BN_FOOD: Record<string, string> = {
  rosogolla: 'রসগোল্লা',
  sandesh: 'সন্দেশ',
  'mishti-doi': 'মিষ্টি দই',
  'kathi-roll': 'কাঠি রোল',
  fuchka: 'ফুচকা',
  jhalmuri: 'ঝালমুড়ি',
  ghugni: 'ঘুগনি',
  'luchi-alur-dom': 'লুচি-আলুর দম',
  'ilish-bhapa': 'ইলিশ ভাপা',
  biryani: 'বিরিয়ানি',
  'mutton-chop': 'মাটন চপ',
  'fish-fry': 'ফিশ ফ্রাই',
  'cha-bhar': 'ভাঁড়ের চা',
  singara: 'সিঙাড়া',
  jilipi: 'জিলিপি',
};
const FOOD_EN: Record<string, string> = {
  rosogolla: 'a rosogolla',
  sandesh: 'a sandesh',
  'mishti-doi': 'mishti doi',
  'kathi-roll': 'a kathi roll',
  fuchka: 'fuchka',
  jhalmuri: 'jhalmuri',
  ghugni: 'ghugni',
  'luchi-alur-dom': 'luchi and alur dom',
  'ilish-bhapa': 'ilish bhapa',
  biryani: 'biryani',
  'mutton-chop': 'a mutton chop',
  'fish-fry': 'a fish fry',
  'cha-bhar': 'cha in a bhar',
  singara: 'a singara',
  jilipi: 'a jilipi',
};
export const FOOD_TRAIL_IDS = Object.keys(FOOD_EN);

const foodSteps = (): Step[] =>
  FOOD_TRAIL_IDS.map((id) =>
    happen(`eat-${id}`, `Try ${FOOD_EN[id]}`, ateEvent(id), { bn: `${BN_FOOD[id]} খান` }),
  );

const minigameMission = (
  id: string,
  title: string,
  blurb: string,
  startAt: { x: number; z: number },
  game: string,
  stepText: string,
  stepBn: string,
  reward: number,
  extra: Partial<MissionDef> = {},
): MissionDef => ({
  id,
  title,
  blurb,
  category: 'minigame',
  start: startAt,
  reward,
  steps: [
    go('arrive', `Walk to the spot: ${title}`, startAt, { r: 12 }),
    happen('play', stepText, minigameWinEvent(game), { bn: stepBn }),
  ],
  ...extra,
});

const maidanSpot = { x: 190, z: 150 };
const pandalLoop = [
  plazaOf('puja-pandals', 0, 6),
  plazaOf('shyambazar-crossing'),
  plazaOf('gariahat-crossing'),
  plazaOf('hogg-market'),
  plazaOf('millennium-park'),
];

export const EXTRA_MISSIONS: MissionDef[] = [
  // ---- taxi -------------------------------------------------------------------------------
  {
    id: 'taxi-college-street',
    title: 'College Street Fare',
    blurb: 'Two students from Sealdah need a lift to the Coffee House, then on to the Maidan.',
    category: 'taxi',
    start: plazaOf('sealdah-station'),
    reward: 280,
    timeLimit: 150,
    steps: [
      go('pickup', 'Pick up the students at Sealdah Station', plazaOf('sealdah-station'), {
        vehicle: 'taxi',
      }),
      go('drop-1', 'Drop them at the College Street Coffee House', plazaOf('coffee-house'), {
        vehicle: 'taxi',
      }),
      go('drop-2', 'Next fare: the Maidan', nearOf('victoria-memorial', 0, 70), {
        vehicle: 'taxi',
        r: 14,
      }),
    ],
  },
  {
    id: 'taxi-howrah-gariahat',
    title: 'Howrah to Gariahat',
    blurb:
      'A family with big suitcases has just got off the train at Howrah. Take them across the river.',
    category: 'taxi',
    start: plazaOf('howrah-station'),
    reward: 350,
    timeLimit: 200,
    steps: [
      go('pickup', 'Collect the family at Howrah Station', plazaOf('howrah-station'), {
        vehicle: 'taxi',
      }),
      go('bridge', 'Cross Howrah Bridge', centreOf('howrah-bridge'), { vehicle: 'taxi', r: 14 }),
      go('drop', 'Drop them at Gariahat Crossing', plazaOf('gariahat-crossing'), {
        vehicle: 'taxi',
      }),
    ],
  },
  {
    id: 'taxi-night-fare',
    title: 'Late Night Fare',
    blurb: 'The city glows after dark. A theatre-goer wants to get home from Rabindra Sadan.',
    category: 'taxi',
    start: plazaOf('rabindra-sadan'),
    reward: 320,
    setHour: 22,
    timeLimit: 180,
    steps: [
      go('pickup', 'Pick up the theatre-goer at Rabindra Sadan', plazaOf('rabindra-sadan'), {
        vehicle: 'taxi',
      }),
      go('drop-1', 'Drive past the Victoria Memorial', plazaOf('victoria-memorial'), {
        vehicle: 'taxi',
        r: 14,
      }),
      go('drop-2', 'Drop them at Dhakuria Lake', plazaOf('dhakuria-rowing'), { vehicle: 'taxi' }),
    ],
  },
  // ---- delivery ---------------------------------------------------------------------------
  {
    id: 'delivery-flowers',
    title: 'Flowers from Mullick Ghat',
    blurb: 'Fresh marigolds for the Kalighat temple, straight from the flower market.',
    category: 'delivery',
    start: plazaOf('mullick-ghat'),
    reward: 260,
    timeLimit: 140,
    steps: [
      go('load', 'Load the marigolds at Mullick Ghat', plazaOf('mullick-ghat')),
      go('temple', 'Deliver them to the Kalighat Temple', plazaOf('kalighat-temple'), { r: 12 }),
      happen('hand-over', 'Hand the garlands to the priest', deliveredEvent('flowers'), {
        bn: 'মালাগুলো পুরোহিতকে দিন',
      }),
    ],
  },
  {
    id: 'delivery-sweets',
    title: 'Sweet Boxes',
    blurb: 'Pack of sandesh from the Shyambazar shop for the neighbours before the festival.',
    category: 'delivery',
    start: plazaOf('shyambazar-crossing'),
    reward: 240,
    timeLimit: 150,
    steps: [
      go('pickup', 'Collect the sweet boxes at Shyambazar', plazaOf('shyambazar-crossing')),
      go('drop-1', 'Deliver the first box at Gariahat', plazaOf('gariahat-crossing')),
      go('drop-2', 'Deliver the second box at Hogg Market', plazaOf('hogg-market'), { r: 12 }),
    ],
  },
  {
    id: 'delivery-fish',
    title: 'Fish before Lunch',
    blurb: 'The fish is fresh and so is the aunty waiting for it. Keep moving!',
    category: 'delivery',
    start: plazaOf('howrah-station'),
    reward: 270,
    timeLimit: 130,
    steps: [
      go('pickup', 'Pick up the fish at the Howrah market', plazaOf('howrah-station', 20, 10)),
      go('drop', 'Bring it to the kitchen near Gariahat', plazaOf('gariahat-crossing', -20, 12), {
        r: 12,
      }),
    ],
  },
  {
    id: 'delivery-books',
    title: 'Books for the Library',
    blurb: 'Carry a bundle of second-hand books from the College Street stalls to Nandan.',
    category: 'delivery',
    start: plazaOf('presidency-senate-house'),
    reward: 230,
    timeLimit: 160,
    steps: [
      go(
        'pickup',
        'Take the bundle from the bookseller',
        plazaOf('presidency-senate-house', -14, 4),
      ),
      go('drop-1', 'Leave one pile at the Academy of Fine Arts', plazaOf('academy-of-fine-arts'), {
        r: 12,
      }),
      go('drop-2', 'Bring the rest to Nandan', plazaOf('nandan'), { r: 12 }),
    ],
  },
  // ---- public transport -------------------------------------------------------------------
  {
    id: 'tram-conductor',
    title: 'Tram Conductor for a Day',
    blurb: 'Punch five tickets on the old tram and call out the stops: "Esplanade, Esplanade!"',
    category: 'tram',
    start: plazaOf('writers-building'),
    reward: 300,
    steps: [
      go('stop', "Find the tram stop near Writers' Building", plazaOf('writers-building'), {
        r: 12,
      }),
      happen('board', 'Hop aboard the tram', tramEvent('board'), { bn: 'ট্রামে উঠুন' }),
      happen('tickets', 'Punch five tickets', tramEvent('ticket'), {
        count: 5,
        bn: 'পাঁচটা টিকিট কাটুন',
      }),
      happen('alight', 'Get off at the last stop', tramEvent('alight')),
    ],
  },
  {
    id: 'metro-explorer',
    title: 'Metro Explorer',
    blurb: "Ride India's oldest metro: visit five stations on the North-South line.",
    category: 'metro',
    start: { x: 67, z: -34 },
    reward: 400,
    steps: ['esplanade', 'maidan', 'park-street', 'kalighat', 'shyambazar'].map((s) =>
      happen(`arrive-${s}`, `Ride to ${s.replace('-', ' ')} station`, metroArriveEvent(s)),
    ),
  },
  // ---- photo / food / books ---------------------------------------------------------------
  {
    id: 'photo-tour',
    title: 'Postcard Photographer',
    blurb: 'Take a photograph of five famous places for the family album.',
    category: 'photo',
    start: plazaOf('victoria-memorial'),
    reward: 380,
    steps: [
      'victoria-memorial',
      'howrah-bridge',
      'princep-ghat',
      'science-city',
      'marble-palace',
    ].map((id) => happen(`photo-${id}`, `Photograph ${id.replace(/-/g, ' ')}`, photoEvent(id))),
  },
  {
    id: 'food-trail',
    title: 'The Great Kolkata Food Trail',
    blurb: 'Fifteen dishes, one city. Eat your way from rosogolla to jilipi.',
    category: 'food',
    start: plazaOf('hogg-market'),
    reward: 600,
    steps: foodSteps(),
  },
  {
    id: 'book-hunt',
    title: 'Book Hunt on College Street',
    blurb: 'Hunt through the book stalls and collect eight old favourites before the rain.',
    category: 'bookhunt',
    start: plazaOf('presidency-senate-house'),
    reward: 320,
    steps: [
      gather(
        'books',
        'Collect the eight books',
        ring(plazaOf('presidency-senate-house', 0, 14), 22, 8),
        {
          radius: 5,
          bn: 'আটটা বই খুঁজে নিন',
        },
      ),
    ],
  },
  // ---- water ------------------------------------------------------------------------------
  {
    id: 'ferry-crossing',
    title: 'Ferry Across the Hooghly',
    blurb: 'Take the ferry from Princep Ghat to Howrah and back again.',
    category: 'ferry',
    start: plazaOf('princep-ghat'),
    reward: 300,
    steps: [
      go('ghat', 'Go to the jetty at Princep Ghat', plazaOf('princep-ghat'), { r: 12 }),
      happen('to-howrah', 'Cross the river to Howrah', ferryArriveEvent('howrah')),
      happen('back', 'Cross back to Princep Ghat', ferryArriveEvent('princep-ghat')),
    ],
  },
  // ---- races / runs -----------------------------------------------------------------------
  {
    id: 'rickshaw-race',
    title: 'Rickshaw Race',
    blurb: 'Pedal-power! Reach every checkpoint on a rickshaw before the bell rings.',
    category: 'race',
    start: plazaOf('hogg-market'),
    reward: 330,
    timeLimit: 120,
    steps: [
      go('cp1', 'Checkpoint 1: Gariahat', plazaOf('gariahat-crossing'), {
        vehicle: 'rickshaw',
        r: 12,
      }),
      go('cp2', 'Checkpoint 2: Tangra', plazaOf('tangra-chinatown'), {
        vehicle: 'rickshaw',
        r: 12,
      }),
      go('cp3', 'Checkpoint 3: Coffee House', plazaOf('coffee-house'), {
        vehicle: 'rickshaw',
        r: 12,
      }),
      go('cp4', 'Finish: Presidency', plazaOf('presidency-senate-house'), {
        vehicle: 'rickshaw',
        r: 12,
      }),
    ],
  },
  {
    id: 'mullick-ghat-flower-run',
    title: 'Mullick Ghat Flower Run',
    blurb: 'At dawn, gather marigold, hibiscus and lotus, then rush them to the Puja pandal.',
    category: 'delivery',
    start: plazaOf('mullick-ghat', -10, 0),
    reward: 330,
    setHour: 5.5,
    timeLimit: 170,
    steps: [
      gather(
        'flowers',
        'Gather the flowers around the market',
        ring(plazaOf('mullick-ghat', 0, -8), 14, 6),
        {
          radius: 4,
          bn: 'ফুল জোগাড় করুন',
        },
      ),
      go('pandal', 'Rush them to the Puja pandal', plazaOf('puja-pandals', 0, 6), { r: 12 }),
    ],
  },
  {
    id: 'kumartuli-idol-delivery',
    title: 'Idol Delivery from Kumartuli',
    blurb: 'Carry a clay idol gently to the pandal. Bumps and crashes will break it!',
    category: 'delivery',
    start: plazaOf('kumartuli'),
    reward: 450,
    timeLimit: 220,
    failEvents: [FRAGILE_BROKEN],
    steps: [
      go('load', 'Load the idol at Kumartuli', plazaOf('kumartuli')),
      go('pandal', 'Drive slowly to the pandal', plazaOf('puja-pandals', 0, 6), { r: 12 }),
      happen('hand-over', 'Place the idol on the stage', deliveredEvent('idol')),
    ],
  },
  {
    id: 'pandal-parikrama',
    title: 'Pandal Parikrama',
    blurb: 'Pandal-hop through five pandals and collect a stamp at each one.',
    category: 'pandal',
    start: pandalLoop[0]!,
    reward: 500,
    setHour: 19,
    steps: pandalLoop.flatMap((p, i) => [
      go(`go-${i + 1}`, `Walk to pandal ${i + 1}`, p, { r: 14 }),
      happen(`stamp-${i + 1}`, `Get stamp ${i + 1}`, stampEvent(i + 1)),
    ]),
  },
  // ---- mini-games -------------------------------------------------------------------------
  minigameMission(
    'kite-festival',
    'Kite Flying: Vishwakarma Puja',
    "On Vishwakarma Puja the sky fills with kites. Cut the others' strings!",
    plazaOf('victoria-memorial', 60, 30),
    'kite',
    'Win a kite fight',
    'ঘুড়ির লড়াইয়ে জিতুন',
    260,
    { setHour: 15 },
  ),
  minigameMission(
    'maidan-football',
    'Maidan Football',
    'A pick-up game of football on the Maidan. Mohun-Bagan or East-Bengal: everyone plays.',
    maidanSpot,
    'football',
    'Win the match',
    'ম্যাচ জিতুন',
    240,
  ),
  minigameMission(
    'maidan-cricket',
    'Maidan Cricket',
    'Gully-style cricket with a tennis ball and a lamp-post wicket.',
    { x: maidanSpot.x + 30, z: maidanSpot.z - 10 },
    'cricket',
    'Win the match',
    'ম্যাচ জিতুন',
    240,
  ),
  minigameMission(
    'carrom-club',
    'Carrom Club',
    'The neighbourhood carrom champion challenges you to a board.',
    plazaOf('coffee-house', -10, 4),
    'carrom',
    'Beat the champion at carrom',
    'ক্যারমে চ্যাম্পিয়নকে হারান',
    230,
  ),
  minigameMission(
    'cha-phuchka-rush',
    'Cha and Phuchka Rush',
    'The evening crowd is here! Pour the cha and fill the phuchka as fast as you can.',
    plazaOf('gariahat-crossing', 14, 6),
    'cha-phuchka',
    'Serve the rush',
    'ভিড় সামলান',
    250,
  ),
  minigameMission(
    'haggle-daam-dor',
    'Daam-Dor at New Market',
    'Never pay the first price! Haggle with the shopkeeper.',
    plazaOf('hogg-market', -12, 4),
    'haggle',
    'Win the bargain',
    'দরাদরিতে জিতুন',
    220,
  ),
  minigameMission(
    'bus-conductor-route',
    'Bus Conductor',
    'Hang off the door and call "Esplanade, Esplanade!" while collecting fares.',
    plazaOf('sealdah-station', -14, 6),
    'bus-conductor',
    'Complete the bus route',
    'বাসের রুট শেষ করুন',
    260,
  ),
  minigameMission(
    'hilsa-market',
    'Hilsa at the Fish Market',
    'Pick the best ilish before the other buyers get to it.',
    plazaOf('howrah-station', 24, 8),
    'hilsa',
    'Win at the fish market',
    'মাছের বাজারে জিতুন',
    260,
  ),
  {
    id: 'adda-table-games',
    title: 'Adda: Table Games',
    blurb:
      'Win a game of Ludo and a game of carrom at the Coffee House adda. (Chess is not in the mini-game set.)',
    category: 'minigame',
    start: plazaOf('coffee-house'),
    reward: 350,
    setHour: 17.5,
    steps: [
      go('arrive', 'Find a table at the Coffee House', plazaOf('coffee-house'), { r: 12 }),
      happen('ludo', 'Win at Ludo', minigameWinEvent('ludo'), { bn: 'লুডোতে জিতুন' }),
      happen('carrom', 'Win at carrom', minigameWinEvent('carrom'), { bn: 'ক্যারমে জিতুন' }),
    ],
  },
  minigameMission(
    'dhunuchi-contest',
    'Dhunuchi Dance Contest',
    'Dance with a smoking dhunuchi in each hand. Keep the beat to the dhaak!',
    plazaOf('puja-pandals', 10, 12),
    'dhunuchi',
    'Win the dance contest',
    'নাচের প্রতিযোগিতায় জিতুন',
    260,
    { setHour: 20, requires: ['durga-puja-night'] },
  ),
];

/** Every mission in the game: the original five, the extras, the story chain, then Raater Shohor. */
export const ALL_MISSIONS: MissionDef[] = [
  ...MISSIONS,
  ...EXTRA_MISSIONS,
  ...STORY_MISSIONS,
  ...NIGHT_MISSIONS,
  ...HIDDEN_MISSIONS,
];

for (const m of EXTRA_MISSIONS) {
  const n = NAMES[m.id];
  if (!n) continue;
  m.titleBn = n[0];
  registerMissionName(m.id, { bengali: n[0], romanised: n[1], english: m.title });
}
