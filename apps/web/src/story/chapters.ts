import { LETTERS, STORY_CHAPTER_IDS, type Letter, type StoryChapterId } from './lettersData';

/** Ids of the story characters (see storyNpcs.ts). */
export const NPC_IDS = [
  'thakuma',
  'pishi',
  'taxi-dada',
  'chawala-kaku',
  'tram-conductor',
  'college-friend',
  'idol-maker',
  'bookseller',
  // Raater Shohor (arc 2)
  'bhola',
  'munni-didi',
  'lahiri-babu',
  'montu',
  'depot-babu',
  'daroga-haldar',
  'shyamal-babu',
] as const;
export type StoryNpcId = (typeof NPC_IDS)[number];

/** "Ghore Pherar Golpo": the story of coming home. */
export const STORY_TITLE = {
  bengali: 'ঘরে ফেরার গল্প',
  romanised: 'Ghore Pherar Golpo',
  english: 'The Story of Coming Home',
};

export interface ChapterInfo {
  id: StoryChapterId;
  /** Id of the mission that plays this chapter. */
  missionId: string;
  bengali: string;
  romanised: string;
  english: string;
  /** Story characters standing in the city during this chapter. */
  npcs: readonly StoryNpcId[];
}

export const storyMissionId = (chapterId: string): string => `story-${chapterId}`;

type Row = [StoryChapterId, string, string, string, readonly StoryNpcId[]];
const ROWS: Row[] = [
  ['arrival', 'ঘরে পৌঁছনো', 'Ghore pouchhono', 'Arrival', ['taxi-dada', 'thakuma', 'pishi']],
  ['mishti', 'ঠাকুমার মিষ্টি', 'Thakumar mishti', "Thakuma's Sweet", ['thakuma', 'pishi']],
  ['new-clothes', 'পুজোর নতুন জামা', 'Pujor notun jama', 'New Clothes', ['pishi', 'thakuma']],
  ['invitations', 'নিমন্ত্রণের চিঠি', 'Nimontronor chithi', 'Invitations', ['pishi', 'thakuma']],
  ['idol', 'কুমারটুলির প্রতিমা', 'Kumartulir protima', 'The Idol', ['idol-maker', 'thakuma']],
  [
    'adda',
    'কফি হাউসের আড্ডা',
    'Coffee Houser adda',
    'Adda Night',
    ['college-friend', 'bookseller'],
  ],
  ['rooftop', 'ছাদের রাত', 'Chhader raat', 'Rooftop Night', ['pishi', 'thakuma']],
  ['bijoya', 'বিজয়ার প্রণাম', 'Bijoyar pronam', 'Bijoya Greetings', ['thakuma', 'pishi']],
  ['tram', 'ট্রামের দুপুর', 'Tramer dupur', 'The Tram', ['tram-conductor', 'college-friend']],
  ['ferry', 'গঙ্গার ওপারে', 'Gongar opare', 'Across the Ganga', ['taxi-dada']],
  ['book-fair', 'বইমেলা', 'Boi mela', 'Book Fair', ['bookseller', 'college-friend']],
  ['rain', 'বৃষ্টির বিকেল', 'Brishtir bikel', 'A Rainy Afternoon', ['chawala-kaku']],
  ['winter', 'শীতের সকাল', 'Sheeter shokal', 'Winter Morning', ['pishi', 'chawala-kaku']],
  ['chai', 'ভাঁড়ের চা', 'Bharer cha', 'Cha in a Bhar', ['chawala-kaku', 'taxi-dada']],
  [
    'farewell',
    'বিদায়ের আগে',
    'Bidayer age',
    'Farewell',
    ['thakuma', 'pishi', 'taxi-dada', 'chawala-kaku', 'college-friend'],
  ],
  [
    'homecoming',
    'ঘরে ফেরা',
    'Ghore phera',
    'Homecoming',
    ['thakuma', 'pishi', 'college-friend', 'chawala-kaku'],
  ],
];

export const CHAPTERS: readonly ChapterInfo[] = ROWS.map(
  ([id, bengali, romanised, english, npcs]) => ({
    id,
    missionId: storyMissionId(id),
    bengali,
    romanised,
    english,
    npcs,
  }),
);

export const chapterInfo = (chapterId: string): ChapterInfo | null =>
  CHAPTERS.find((c) => c.id === chapterId) ?? null;

/** The next chapter after `chapterId`, or null at the end. */
export const nextChapter = (chapterId: string): ChapterInfo | null => {
  const i = STORY_CHAPTER_IDS.findIndex((c) => c === chapterId);
  return i >= 0 ? (chapterInfo(STORY_CHAPTER_IDS[i + 1] ?? '') ?? null) : null;
};

/** The Thakuma letter to unlock (`letters.unlock(chapterId)`) when a chapter is completed. */
export const chapterLetter = (chapterId: string): Letter | null =>
  LETTERS.find((l) => l.chapterId === chapterId) ?? null;

/** Chapter whose mission id this is, or null. */
export const chapterOfMission = (missionId: string): StoryChapterId | null =>
  CHAPTERS.find((c) => c.missionId === missionId)?.id ?? null;
