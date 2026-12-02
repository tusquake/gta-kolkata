import { registerMissionName } from '../i18n/missionNames';
import { gather, go, happen, ring, stay } from '../missions/build';
import {
  FRAGILE_BROKEN,
  ateEvent,
  boughtEvent,
  choiceEvent,
  deliveredEvent,
  ferryArriveEvent,
  minigameWinEvent,
  talkEvent,
  tramEvent,
} from '../missions/events';
import type { MissionDef } from '../missions/runner';
import { plazaOf, type Pos } from '../missions/sites';
import { CHAPTERS, chapterInfo, chapterLetter, storyMissionId } from './chapters';

export { chapterLetter };

/**
 * "Ghore Pherar Golpo": a young Kolkata native comes home a week before Durga Puja. Sixteen small,
 * warm chapters, each one a mission chained with `requires`. No violence, only chai and chaos.
 * All text is original; Bengali has not been reviewed by a native speaker.
 */

/** Thakuma's flat, just east of Gariahat Crossing. */
export const STORY_HOME: Pos = plazaOf('gariahat-crossing', 30, 10);

const arrivalPoint = plazaOf('sealdah-station');
const sweetShops = [
  plazaOf('shyambazar-crossing', 14, 2),
  plazaOf('hogg-market', 10, 2),
  plazaOf('tangra-chinatown', -8, 2),
];

interface ChapterSpec {
  id: string;
  blurb: string;
  reward: number;
  start: Pos;
  steps: MissionDef['steps'];
  extra?: Partial<MissionDef>;
}

const SPECS: ChapterSpec[] = [
  {
    id: 'arrival',
    blurb:
      'You have landed after years abroad. Dada the taxi driver is waiting at Sealdah with a grin.',
    reward: 200,
    start: arrivalPoint,
    steps: [
      happen('dada', 'Say hello to Dada the taxi driver', talkEvent('taxi-dada'), {
        bn: 'ট্যাক্সিওয়ালা দাদার সঙ্গে কথা বলুন',
      }),
      go('home', "Go home to Thakuma's flat near Gariahat", STORY_HOME, { r: 12, bn: 'বাড়ি যান' }),
      happen('thakuma', "Touch Thakuma's feet and say hello", talkEvent('thakuma'), {
        bn: 'ঠাকুমাকে প্রণাম করুন',
      }),
      happen('pishi', 'Let Pishi hug you (she has been cooking since dawn)', talkEvent('pishi'), {
        bn: 'পিসির সঙ্গে দেখা করুন',
      }),
    ],
  },
  {
    id: 'mishti',
    blurb: 'Thakuma will not say which mishti she loves. Taste three shops and find the exact one.',
    reward: 250,
    start: STORY_HOME,
    steps: [
      happen('hint', 'Ask Thakuma for a hint about her favourite mishti', talkEvent('thakuma'), {
        bn: 'ঠাকুমার কাছে ইঙ্গিত চান',
      }),
      go('shop-1', 'Visit the first sweet shop at Shyambazar', sweetShops[0]!, {
        bn: 'প্রথম মিষ্টির দোকান',
      }),
      happen('taste-1', 'Taste the rosogolla', ateEvent('rosogolla')),
      go('shop-2', 'Visit the second shop at Hogg Market', sweetShops[1]!, {
        bn: 'দ্বিতীয় দোকান',
      }),
      happen('taste-2', 'Taste the mishti doi', ateEvent('mishti-doi')),
      go('shop-3', 'Visit the third shop at Tangra', sweetShops[2]!, { bn: 'তৃতীয় দোকান' }),
      happen('taste-3', 'Taste the sandesh', ateEvent('sandesh')),
      happen('pick', 'Pick the one Thakuma loves', choiceEvent('mishti', 'sandesh'), {
        bn: 'ঠাকুমার পছন্দেরটা বেছে নিন',
      }),
      go('home', 'Take the box home', STORY_HOME, { r: 12 }),
    ],
  },
  {
    id: 'new-clothes',
    blurb: 'No Puja without new clothes! Pishi sends you to New Market with a list and a budget.',
    reward: 300,
    start: STORY_HOME,
    steps: [
      go('market', 'Go to New Market (Hogg Market)', plazaOf('hogg-market'), {
        bn: 'নিউ মার্কেটে যান',
      }),
      happen('haggle', 'Bargain like a true Kolkatan (daam-dor!)', minigameWinEvent('haggle'), {
        bn: 'দরাদরি করুন',
      }),
      happen('saree', 'Buy a saree for Thakuma', boughtEvent('saree'), {
        bn: 'ঠাকুমার জন্য শাড়ি কিনুন',
      }),
      happen('panjabi', 'Buy a panjabi for yourself', boughtEvent('panjabi'), {
        bn: 'নিজের জন্য পাঞ্জাবি কিনুন',
      }),
      go('home', 'Bring the bags home', STORY_HOME, { r: 12 }),
    ],
  },
  {
    id: 'invitations',
    blurb:
      'Deliver the Puja invitation cards to relatives all over the city. Each one will make you stay for tea.',
    reward: 350,
    start: STORY_HOME,
    steps: [
      go('rel-1', 'Mejo Kaku at Shyambazar', plazaOf('shyambazar-crossing'), {
        bn: 'মেজ কাকু, শ্যামবাজার',
      }),
      happen('card-1', 'Hand over the first card', deliveredEvent('invitation-1')),
      go('rel-2', 'Boro Jethu near the Alipore zoo', plazaOf('alipore-zoo-gate'), {
        bn: 'বড় জেঠু, আলিপুর',
      }),
      happen('card-2', 'Hand over the second card', deliveredEvent('invitation-2')),
      go('rel-3', 'Chhoto Mama by Dhakuria Lake', plazaOf('dhakuria-rowing'), {
        bn: 'ছোট মামা, ঢাকুরিয়া',
      }),
      happen('card-3', 'Hand over the third card', deliveredEvent('invitation-3')),
      go('rel-4', 'Mashi at Millennium Park', plazaOf('millennium-park'), {
        bn: 'মাসি, মিলেনিয়াম পার্ক',
      }),
      happen('card-4', 'Hand over the last card', deliveredEvent('invitation-4')),
    ],
  },
  {
    id: 'idol',
    blurb:
      'The idol maker of Kumartuli needs a hand: carry the little Durga to the pandal without a single crack.',
    reward: 500,
    start: plazaOf('kumartuli'),
    extra: { failEvents: [FRAGILE_BROKEN], timeLimit: 260 },
    steps: [
      happen('maker', 'Meet the idol maker at Kumartuli', talkEvent('idol-maker'), {
        bn: 'প্রতিমা শিল্পীর সঙ্গে কথা বলুন',
      }),
      go('load', 'Carefully lift the idol onto the cart', plazaOf('kumartuli', 6, 0), {
        bn: 'প্রতিমা তুলুন',
      }),
      go('pandal', 'Carry it slowly to the pandal', plazaOf('puja-pandals', 0, 6), {
        r: 12,
        bn: 'প্যান্ডেলে নিয়ে যান',
      }),
      happen('place', 'Place the idol on the stage', deliveredEvent('idol')),
    ],
  },
  {
    id: 'adda',
    blurb:
      'An old friend, a corner table and endless conversation: the College Street Coffee House adda.',
    reward: 350,
    start: plazaOf('coffee-house'),
    extra: { setHour: 18 },
    steps: [
      go('arrive', 'Go up to the Coffee House', plazaOf('coffee-house'), { bn: 'কফি হাউসে যান' }),
      happen('friend', 'Find your college friend', talkEvent('college-friend'), {
        bn: 'কলেজের বন্ধুর সঙ্গে কথা বলুন',
      }),
      happen('cha', 'Order a bhar of cha', ateEvent('cha-bhar')),
      happen('fish-fry', 'Share a fish fry', ateEvent('fish-fry')),
      stay('adda', 'Let the adda flow', plazaOf('coffee-house'), 12, { bn: 'আড্ডা চলুক' }),
    ],
  },
  {
    id: 'rooftop',
    blurb:
      "Pishi has laid out mats on the roof. The whole city glitters; the neighbours' radios hum.",
    reward: 300,
    start: STORY_HOME,
    extra: { setHour: 20 },
    steps: [
      go('home', 'Climb up to the rooftop of the flat', STORY_HOME, { r: 6, bn: 'ছাদে উঠুন' }),
      stay('view', 'Look at the city lights', STORY_HOME, 14, { r: 8, bn: 'শহরের আলো দেখুন' }),
      happen('pishi', 'Chat with Pishi under the stars', talkEvent('pishi')),
    ],
  },
  {
    id: 'bijoya',
    blurb:
      'It is Dashami. Sweets in hand, you go round to say Subho Bijoya to everyone, neighbours included.',
    reward: 400,
    start: STORY_HOME,
    extra: { setHour: 11 },
    steps: [
      happen('thakuma', "Take Thakuma's blessings first", talkEvent('thakuma'), {
        bn: 'ঠাকুমার আশীর্বাদ নিন',
      }),
      go('kalighat', 'Pronam at the Kalighat Temple', plazaOf('kalighat-temple'), {
        r: 12,
        bn: 'কালীঘাটে প্রণাম',
      }),
      go(
        'neighbours',
        'Share sweets with the neighbours near Nakhoda Mosque',
        plazaOf('nakhoda-mosque'),
        { r: 12, bn: 'প্রতিবেশীদের মিষ্টি দিন' },
      ),
      go('jorasanko', 'Greet the family at Jorasanko', plazaOf('jorasanko-thakurbari'), {
        r: 12,
        bn: 'জোড়াসাঁকোয় শুভ বিজয়া',
      }),
      happen('sweets', 'Hand out the sweets', deliveredEvent('sweets')),
    ],
  },
  {
    id: 'tram',
    blurb: 'The tram conductor remembers you from your school days. One ride, two nostalgic bells.',
    reward: 350,
    start: plazaOf('writers-building'),
    steps: [
      happen('conductor', 'Say hello to the tram conductor', talkEvent('tram-conductor'), {
        bn: 'ট্রামের কন্ডাক্টরকে নমস্কার',
      }),
      happen('board', 'Climb into the tram', tramEvent('board')),
      go('stop', 'Ride to College Street', plazaOf('coffee-house'), {
        r: 14,
        bn: 'কলেজ স্ট্রিটে নামুন',
      }),
      happen('alight', 'Step off the tram', tramEvent('alight')),
    ],
  },
  {
    id: 'ferry',
    blurb: 'Ferry across the Ganga at sunset: the best five rupees you will spend all year.',
    reward: 350,
    start: plazaOf('princep-ghat'),
    extra: { setHour: 17 },
    steps: [
      go('ghat', 'Go to Princep Ghat', plazaOf('princep-ghat'), {
        r: 12,
        bn: 'প্রিন্সেপ ঘাটে যান',
      }),
      happen('cross', 'Ride to Howrah', ferryArriveEvent('howrah'), { bn: 'হাওড়ায় পৌঁছন' }),
      go('howrah', 'Walk along the Howrah ghat', plazaOf('howrah-station'), { r: 14 }),
      happen('dada', 'Wave at Dada, who found you anyway', talkEvent('taxi-dada')),
    ],
  },
  {
    id: 'book-fair',
    blurb: 'The winter book fair. Collect the books on your list and chat with the old bookseller.',
    reward: 400,
    start: plazaOf('nandan'),
    steps: [
      go('fair', 'Enter the book fair near Nandan', plazaOf('nandan'), {
        r: 12,
        bn: 'বইমেলায় ঢুকুন',
      }),
      gather(
        'books',
        'Collect the four books on your list',
        ring(plazaOf('nandan', 0, 14), 18, 4),
        { radius: 5, bn: 'চারটে বই খুঁজুন' },
      ),
      happen('seller', 'Chat with the College Street bookseller', talkEvent('bookseller'), {
        bn: 'বইওয়ালার সঙ্গে গল্প করুন',
      }),
    ],
  },
  {
    id: 'rain',
    blurb: 'The skies open. Dash to the nearest chai stall and wait it out over telebhaja.',
    reward: 300,
    start: plazaOf('dhakuria-rowing'),
    steps: [
      go('shelter', 'Run to the chai stall by Dhakuria Lake', plazaOf('dhakuria-rowing', 10, 4), {
        r: 8,
        bn: 'চায়ের দোকানে দৌড়ন',
      }),
      happen('telebhaja', 'Eat hot telebhaja', ateEvent('telebhaja')),
      stay('wait', 'Wait for the rain to ease', plazaOf('dhakuria-rowing', 10, 4), 10, {
        r: 8,
        bn: 'বৃষ্টি থামার অপেক্ষা',
      }),
    ],
  },
  {
    id: 'winter',
    blurb: 'Soft sunlight, nolen gur and a picnic at Eco Park: Kolkata winters are small miracles.',
    reward: 400,
    start: plazaOf('gariahat-crossing'),
    steps: [
      go('eco', 'Go to Eco Park for a winter picnic', plazaOf('eco-park'), {
        r: 14,
        bn: 'ইকো পার্কে পিকনিক',
      }),
      happen('ice-cream', 'Taste nolen gur ice cream', ateEvent('nolen-gur-ice-cream')),
      happen('kite', 'Fly a kite in the winter sun', minigameWinEvent('kite'), {
        bn: 'ঘুড়ি ওড়ান',
      }),
    ],
  },
  {
    id: 'chai',
    blurb:
      'Cha-wala Kaku has been serving the lane for forty years. Help him through the evening rush.',
    reward: 400,
    start: plazaOf('gariahat-crossing', -14, 6),
    steps: [
      happen('kaku', 'Greet Cha-wala Kaku', talkEvent('chawala-kaku'), {
        bn: 'চা-ওয়ালা কাকুকে নমস্কার',
      }),
      happen('rush', 'Serve the evening rush', minigameWinEvent('cha-phuchka'), {
        bn: 'ভিড় সামলান',
      }),
      happen('cha', 'Enjoy a bhar of cha on the house', ateEvent('cha-bhar')),
    ],
  },
  {
    id: 'farewell',
    blurb:
      'Your leave is almost over. Round of goodbyes, a lot of food, a few tears. No one is crying, it is the cha.',
    reward: 450,
    start: STORY_HOME,
    steps: [
      happen('kaku', 'Say goodbye to Cha-wala Kaku', talkEvent('chawala-kaku')),
      happen('friend', 'Say goodbye to your college friend', talkEvent('college-friend')),
      happen('dada', 'Dada will drive you to the station', talkEvent('taxi-dada')),
      go('sealdah', 'Reach Sealdah Station', arrivalPoint, { r: 14, bn: 'শিয়ালদহ স্টেশনে পৌঁছন' }),
      happen('thakuma', 'Thakuma has packed a tiffin for the road', talkEvent('thakuma')),
    ],
  },
  {
    id: 'homecoming',
    blurb:
      'You stood at the gate with your bags. Then you turned back. Home is a place you carry and a place you return to.',
    reward: 700,
    start: arrivalPoint,
    steps: [
      go('turn', 'Turn the taxi round and head home', STORY_HOME, { r: 12, bn: 'বাড়ি ফিরুন' }),
      happen('thakuma', 'Tell Thakuma you are staying', talkEvent('thakuma'), {
        bn: 'ঠাকুমাকে বলুন, আপনি থাকছেন',
      }),
      happen('pishi', 'Pishi starts cooking at once', talkEvent('pishi')),
      stay('dinner', 'Sit down for the family dinner', STORY_HOME, 10, {
        r: 10,
        bn: 'সবাই মিলে খেতে বসুন',
      }),
    ],
  },
];

const chapterOrder = CHAPTERS.map((c) => c.id);

export const STORY_MISSIONS: MissionDef[] = SPECS.map((s) => {
  const idx = chapterOrder.findIndex((c) => c === s.id);
  const info = chapterInfo(s.id)!;
  const prev = idx > 0 ? storyMissionId(chapterOrder[idx - 1]!) : undefined;
  const def: MissionDef = {
    id: storyMissionId(s.id),
    title: `${info.english} (Ghore Pherar Golpo ${idx + 1}/16)`,
    titleBn: info.bengali,
    blurb: s.blurb,
    category: 'story',
    chapter: s.id,
    start: s.start,
    reward: s.reward,
    steps: s.steps,
    ...(prev ? { requires: [prev] } : {}),
    ...s.extra,
  };
  registerMissionName(def.id, {
    bengali: info.bengali,
    romanised: info.romanised,
    english: info.english,
  });
  return def;
});

/** Mission for a chapter id. */
export const storyMission = (chapterId: string): MissionDef | undefined =>
  STORY_MISSIONS.find((m) => m.chapter === chapterId);
