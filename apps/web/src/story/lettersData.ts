// Letter text from Thakuma (Bengali, romanised, English). Not yet reviewed by a native speaker.

/** Story chapter ids, in story order. The story engine unlocks `letters.unlock(id)` per chapter. */
export const STORY_CHAPTER_IDS = [
  'arrival',
  'mishti',
  'new-clothes',
  'invitations',
  'idol',
  'adda',
  'rooftop',
  'bijoya',
  'tram',
  'ferry',
  'book-fair',
  'rain',
  'winter',
  'chai',
  'farewell',
  'homecoming',
] as const;

export type StoryChapterId = (typeof STORY_CHAPTER_IDS)[number];

export interface Letter {
  chapterId: StoryChapterId;
  titleBengali: string;
  titleRomanised: string;
  titleEnglish: string;
  bengali: string;
  romanised: string;
  english: string;
  /** True once a native Bengali speaker has checked the letter. */
  reviewed: boolean;
}

/** Same sign-off for every letter: "Yours, your Thakuma". */
export const LETTER_SIGNOFF = {
  bengali: 'ইতি, তোর ঠাকুমা',
  romanised: 'Iti, tor Thakuma',
  english: 'Yours, your Thakuma',
};

export const LETTERS: readonly Letter[] = [
  {
    chapterId: 'arrival',
    titleBengali: 'এসে পৌঁছনো',
    titleRomanised: 'Eshe pouchhono',
    titleEnglish: 'Arrival',
    bengali:
      'দাদুভাই, কলকাতায় পৌঁছে গেছিস তো? ঠাকুরের কৃপায় নিরাপদে এসেছিস, এটাই আমার শান্তি। দরজায় আমি তোর জন্য প্রদীপ জ্বেলে রেখেছি।',
    romanised:
      'Dadubhai, Kolkatay pouchhe gechhish to? Thakurer kripay nirapode eshechhish, eta-i amar shanti. Dorojay ami tor jonno prodip jele rekhechhi.',
    english:
      "Dear one, you have reached Kolkata, have you not? By God's grace you came safely, and that is my peace. I have kept a lamp lit at the door for you.",
    reviewed: false,
  },
  {
    chapterId: 'mishti',
    titleBengali: 'মিষ্টি মুখ',
    titleRomanised: 'Mishti mukh',
    titleEnglish: 'A Sweet Start',
    bengali:
      'আজ সকালে তোর জন্য নলেন গুড়ের সন্দেশ বানিয়েছি। একটু মিষ্টি মুখ না করলে কি নতুন দিন শুরু হয়?',
    romanised:
      'Aaj shokale tor jonno nolen gurer shondesh baniyechhi. Ektu mishti mukh na korle ki notun din shuru hoy?',
    english:
      'This morning I made nolen gur sandesh for you. Can a new day really begin without something sweet?',
    reviewed: false,
  },
  {
    chapterId: 'new-clothes',
    titleBengali: 'নতুন জামা',
    titleRomanised: 'Notun jama',
    titleEnglish: 'New Clothes',
    bengali:
      'তোর জন্য নতুন জামা কিনেছি, মাপ ঠিক হলে হয়। না হলে বলিস, দর্জিকে দিয়ে ঠিক করিয়ে নেব।',
    romanised:
      'Tor jonno notun jama kinechhi, maap thik hole hoy. Na hole bolish, dorjike diye thik koriye nebo.',
    english:
      'I bought you new clothes, I hope the size is right. If not, tell me and I will have the tailor fix them.',
    reviewed: false,
  },
  {
    chapterId: 'invitations',
    titleBengali: 'নেমন্তন্ন',
    titleRomanised: 'Nemontonno',
    titleEnglish: 'Invitations',
    bengali:
      'পাড়ার সবাইকে নেমন্তন্ন করেছি, তুই না এলে আসর জমবে না। নিজের হাতে চিঠি লিখে দিলাম, ভুলিস না যেন।',
    romanised:
      'Parar shobaike nemontonno korechhi, tui na ele ashor jombe na. Nijer haate chithi likhe dilam, bhulish na jeno.',
    english:
      'I have invited the whole neighbourhood, and without you the gathering will not come alive. I wrote the note with my own hand, so do not forget.',
    reviewed: false,
  },
  {
    chapterId: 'idol',
    titleBengali: 'প্রতিমা',
    titleRomanised: 'Protima',
    titleEnglish: 'The Idol',
    bengali:
      'কুমোরটুলিতে প্রতিমার কাজ শুরু হয়েছে, একদিন গিয়ে দেখে আসিস। মায়ের মুখখানা দেখলেই মনটা ভরে যায়।',
    romanised:
      'Kumortulite protimar kaj shuru hoyechhe, ekdin giye dekhe ashish. Mayer mukhkhana dekhlei monta bhore jay.',
    english:
      "The work on the idols has begun in Kumartuli, go and see it one day. The heart fills just by looking at the Goddess's face.",
    reviewed: false,
  },
  {
    chapterId: 'adda',
    titleBengali: 'আড্ডা',
    titleRomanised: 'Adda',
    titleEnglish: 'Adda',
    bengali:
      'ছোটোবেলায় তোর দাদু সন্ধেবেলা রোয়াকে আড্ডা দিত। তুইও বন্ধুদের নিয়ে বসিস, জীবনে আড্ডার চেয়ে বড়ো সম্পদ নেই।',
    romanised:
      'Chhotobelay tor dadu shondhebela roake adda dito. Tui-o bondhuder niye boshish, jibone addar cheye boro shompod nei.',
    english:
      'When he was young, your grandfather would hold adda on the front step each evening. You too, sit with your friends, there is no greater wealth in life than adda.',
    reviewed: false,
  },
  {
    chapterId: 'rooftop',
    titleBengali: 'ছাদ',
    titleRomanised: 'Chhad',
    titleEnglish: 'The Rooftop',
    bengali:
      'আজ ছাদে আচার রোদে দিয়েছি, আকাশে ঘুড়িও উড়ছে। ছাদে উঠে একবার আকাশটা দেখিস, মন ভালো হবে।',
    romanised:
      'Aaj chhade achar rode diyechhi, akashe ghuri-o urchhe. Chhade uthe ekbar akashta dekhish, mon bhalo hobe.',
    english:
      'Today I put the pickle out to sun on the roof, and kites are flying in the sky. Go up and look at the sky once, it will lift your mood.',
    reviewed: false,
  },
  {
    chapterId: 'bijoya',
    titleBengali: 'বিজয়া',
    titleRomanised: 'Bijoya',
    titleEnglish: 'Bijoya',
    bengali:
      'শুভ বিজয়া, দাদুভাই! বড়োদের প্রণাম করিস আর ছোটোদের মিষ্টি দিস। মা চলে গেলেন, আবার আসছে বছর আসবেন।',
    romanised:
      'Shubho Bijoya, dadubhai! Borader pronam korish ar chhotoder mishti dish. Ma chole gelen, abar aschhe bochhor ashben.',
    english:
      'Happy Bijoya, dear one! Bow to your elders and give sweets to the little ones. The Goddess has left, and she will come again next year.',
    reviewed: false,
  },
  {
    chapterId: 'tram',
    titleBengali: 'ট্রাম',
    titleRomanised: 'Tram',
    titleEnglish: 'The Tram',
    bengali:
      'ট্রামের ঢং ঢং শব্দ শুনলে আজও আমার পুরোনো দিনের কথা মনে পড়ে। একদিন জানালার ধারে বসে ট্রামে চড়ে দেখিস।',
    romanised:
      'Tramer dhong dhong shobdo shunle aajo amar purono diner kotha mone pore. Ekdin janalar dhare boshe trame chore dekhish.',
    english:
      'Even today the ding-ding of the tram brings back old days. One day, ride the tram and sit by the window.',
    reviewed: false,
  },
  {
    chapterId: 'ferry',
    titleBengali: 'ঘাট',
    titleRomanised: 'Ghat',
    titleEnglish: 'The Ferry',
    bengali:
      'গঙ্গার ঘাটে গিয়ে লঞ্চে চড়িস, ওপার থেকে শহরটা অন্যরকম দেখায়। জলের ধারে একটু বসলে মনের ভার নেমে যায়।',
    romanised:
      'Gongar ghate giye lonche chorish, opar theke shohorta onnorokom dekhay. Joler dhare ektu boshle moner bhar neme jay.',
    english:
      'Go to the Ganga ghat and take the launch, the city looks different from the far bank. Sitting by the water a while lifts the weight from the mind.',
    reviewed: false,
  },
  {
    chapterId: 'book-fair',
    titleBengali: 'বইমেলা',
    titleRomanised: 'Boimela',
    titleEnglish: 'Book Fair',
    bengali:
      'বইমেলায় গেলে আমার জন্য একটা পুরোনো গল্পের বই এনে দিস। চশমাটা নতুন করেছি, এবার ঠিক পড়তে পারব।',
    romanised:
      'Boimelay gele amar jonno ekta purono golper boi ene dish. Choshmata notun korechhi, ebar thik porte parbo.',
    english:
      'If you go to the Book Fair, bring me an old storybook. I have new glasses now, so I will be able to read properly.',
    reviewed: false,
  },
  {
    chapterId: 'rain',
    titleBengali: 'বৃষ্টি',
    titleRomanised: 'Brishti',
    titleEnglish: 'Rain',
    bengali: 'বাইরে ঝমঝম বৃষ্টি পড়ছে, তোর জন্য খিচুড়ি চাপিয়েছি। ভিজে ঘুরিস না, সর্দি লাগবে।',
    romanised:
      'Baire jhomjhom brishti porchhe, tor jonno khichuri chapiyechhi. Bhije ghurish na, shordi lagbe.',
    english:
      'It is pouring outside, and I have put khichuri on for you. Do not wander about wet, you will catch a cold.',
    reviewed: false,
  },
  {
    chapterId: 'winter',
    titleBengali: 'শীত',
    titleRomanised: 'Sheet',
    titleEnglish: 'Winter',
    bengali: 'শীত পড়েছে, তোর জন্য একটা নতুন সোয়েটার বুনেছি। গায়ে দিয়ে দেখিস, কেমন গরম।',
    romanised:
      'Sheet porechhe, tor jonno ekta notun sweater bunechhi. Gaye diye dekhish, kemon gorom.',
    english: 'Winter has come, and I knitted you a new sweater. Put it on and see how warm it is.',
    reviewed: false,
  },
  {
    chapterId: 'chai',
    titleBengali: 'ভাঁড়ের চা',
    titleRomanised: 'Bharer cha',
    titleEnglish: 'Tea in a Bhar',
    bengali:
      'ভাঁড়ের চা আমার সবচেয়ে প্রিয়, জানিস তো? পাড়ার কাকুকে বলে রেখেছি, তোর জন্য এক ভাঁড় আলাদা রাখবে।',
    romanised:
      'Bharer cha amar shobcheye priyo, janish to? Parar kakuke bole rekhechhi, tor jonno ek bhar alada rakhbe.',
    english:
      'Tea in a clay cup is my favourite, you know that? I have told the uncle down the lane to keep one cup aside for you.',
    reviewed: false,
  },
  {
    chapterId: 'farewell',
    titleBengali: 'বিদায়',
    titleRomanised: 'Biday',
    titleEnglish: 'Farewell',
    bengali:
      'যাওয়ার সময় চোখে জল আসে, কিন্তু বলি, আবার আসিস। মনে রাখিস, এই শহর আর আমি সবসময় তোর অপেক্ষায় থাকব।',
    romanised:
      'Jawar shomoy chokhe jol ashe, kintu boli, abar ashish. Mone rakhish, ei shohor ar ami shobshomoy tor opekkhay thakbo.',
    english:
      'Tears come at parting, but I say, come again. Remember, this city and I will always be waiting for you.',
    reviewed: false,
  },
  {
    chapterId: 'homecoming',
    titleBengali: 'ঘরে ফেরা',
    titleRomanised: 'Ghore phera',
    titleEnglish: 'Homecoming',
    bengali:
      'ফিরে এসেছিস, আমার সব আনন্দ ফিরে এল। এবার আমরা দুজনে মিলে সব জায়গায় ঘুরব, গল্প করব, মিষ্টি খাব।',
    romanised:
      'Phire eshechhish, amar shob anondo phire elo. Ebar amra dujone mile shob jaygay ghurbo, golpo korbo, mishti khabo.',
    english:
      'You are back, and all my joy has returned. Now the two of us will roam everywhere together, tell stories and eat sweets.',
    reviewed: false,
  },
];
