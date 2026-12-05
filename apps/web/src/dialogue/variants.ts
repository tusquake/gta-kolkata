/**
 * Generated dialogue variety. The hand-written lines in dialogues.json give each busy trigger only
 * 1-4 lines, which repeat within minutes. These templates combine interjections, forms of address
 * and remarks into hundreds of distinct lines per trigger. All start `reviewed: false`.
 */
import type { DialogueCategory, DialogueLine } from './types';

type P = readonly [bn: string, rom: string, en: string];

const join = (parts: P[]): P => [
  parts.map((p) => p[0]).join(' '),
  parts.map((p) => p[1]).join(' '),
  parts.map((p) => p[2]).join(' '),
];

const ADDRESS: P[] = [
  ['দাদা', 'dada', 'brother'],
  ['দিদি', 'didi', 'sister'],
  ['কাকু', 'kaku', 'uncle'],
  ['ভাই', 'bhai', 'bro'],
  ['মাসিমা', 'mashima', 'auntie'],
  ['বন্ধু', 'bondhu', 'friend'],
];

const GREET_OPEN: P[] = [
  ['ওহে', 'Ohe', 'Hey'],
  ['শুনছেন', 'Shunchhen', 'Listen'],
  ['এই যে', 'Ei je', 'Over here'],
  ['আরে', 'Are', 'Oh'],
  ['নমস্কার', 'Nomoshkar', 'Greetings'],
];

const REMARKS: P[] = [
  ['আজ কী গরম!', 'Aaj ki gorom!', 'It is so hot today!'],
  ['মনে হচ্ছে বৃষ্টি হবে।', 'Mone hochhe brishti hobe.', 'Looks like it will rain.'],
  ['চা খেয়েছেন?', 'Cha kheyechhen?', 'Have you had your tea?'],
  ['কোথায় চললেন?', 'Kothay chollen?', 'Where are you off to?'],
  ['ট্রামে যাবেন নাকি?', 'Trame jaben naki?', 'Taking the tram?'],
  ['ভিড়টা দেখেছেন!', 'Bhirta dekhechhen!', 'Look at this crowd!'],
  ['শহরটা আজ জমজমাট।', 'Shohorta aaj jomjomat.', 'The city is lively today.'],
  ['একটু আড্ডা দেবেন?', 'Ektu adda deben?', 'Fancy a little adda?'],
  ['রাস্তা চেনেন তো?', 'Rasta chenen to?', 'You know the way, right?'],
  ['খাওয়াদাওয়া হয়েছে?', 'Khawadawa hoyechhe?', 'Have you eaten?'],
  ['হাওয়াটা বেশ ভালো আজ।', 'Haowata besh bhalo aaj.', 'Nice breeze today.'],
  ['কলেজ স্ট্রিটের দিকে যাচ্ছেন?', 'College Streeter dike jachhen?', 'Heading to College Street?'],
  ['মিষ্টি খাবেন একটা?', 'Mishti khaben ekta?', 'Have a sweet?'],
  ['সাবধানে যাবেন, রাস্তায় গাড়ি।', 'Sabdhane jaben, rastay gari.', 'Careful, there is traffic.'],
  ['পুজোর আর বেশি দেরি নেই।', 'Pujor aar beshi deri nei.', 'Puja is not far off now.'],
  ['ইলিশ উঠেছে বাজারে।', 'Ilish uthechhe bajare.', 'Hilsa has reached the market.'],
  ['ক্রিকেটের খবর শুনেছেন?', 'Cricketer khobor shunechhen?', 'Heard the cricket news?'],
  [
    'আজকাল সব কিছুর দাম বেড়ে গেছে।',
    'Ajkal sob kichhur dam bere gechhe.',
    'Everything costs more these days.',
  ],
  [
    'ময়দানের হাওয়া খেয়ে এলেন?',
    'Moydaner haowa kheye elen?',
    'Back from a breeze at the Maidan?',
  ],
  [
    'ওই মোড়ে নতুন ফুচকাওয়ালা বসেছে।',
    'Oi more notun phuchkawala boseche.',
    'A new phuchka seller set up at that corner.',
  ],
];

const HORN_OPEN: P[] = [
  ['আরে আরে', 'Are are', 'Hey hey'],
  ['ওরে বাবা', 'Ore baba', 'Oh my'],
  ['এই', 'Ei', 'Hey'],
  ['থামুন', 'Thamun', 'Stop'],
  ['কী কাণ্ড', 'Ki kando', 'What a scene'],
];
const HORN_REMARK: P[] = [
  ['হর্ন বাজিয়ে কী হবে?', 'Horn bajiye ki hobe?', 'What is the use of honking?'],
  ['দেখে চালান!', 'Dekhe chalan!', 'Drive carefully!'],
  ['এত তাড়া কীসের?', 'Eto tara kisher?', 'What is the hurry?'],
  ['কানের পর্দা ফাটবে!', 'Kaner porda phatbe!', 'You will burst my eardrums!'],
  ['ধীরে চলুন!', 'Dhire cholun!', 'Slow down!'],
  ['রাস্তা কি আপনার একার?', 'Rasta ki apnar ekar?', 'Is the road yours alone?'],
  ['একটু সবুর করুন!', 'Ektu shobur korun!', 'Have a little patience!'],
  ['জ্যাম তো আমি করিনি!', 'Jam to ami korini!', 'I did not cause the jam!'],
];

const ITEMS: Record<string, P[]> = {
  'near-chai-stall': [
    ['চা', 'cha', 'tea'],
    ['ভাঁড়ের চা', 'bhanrer cha', 'clay-cup tea'],
    ['আদা চা', 'ada cha', 'ginger tea'],
    ['লিকার চা', 'likar cha', 'black tea'],
  ],
  'near-sweet-shop': [
    ['রসগোল্লা', 'rosogolla', 'rosogolla'],
    ['সন্দেশ', 'sandesh', 'sandesh'],
    ['মিষ্টি দই', 'mishti doi', 'sweet curd'],
    ['পান্তুয়া', 'pantua', 'pantua'],
  ],
  'near-phuchka-stall': [
    ['ফুচকা', 'phuchka', 'phuchka'],
    ['ঝালমুড়ি', 'jhalmuri', 'jhalmuri'],
    ['ঘুগনি', 'ghugni', 'ghugni'],
    ['আলুকাবলি', 'alukabli', 'alukabli'],
  ],
};
const CALLS: ((i: P) => P)[] = [
  (i) => [
    `গরম গরম ${i[0]}! আসুন!`,
    `Gorom gorom ${i[1]}! Ashun!`,
    `Piping hot ${i[2]}! Come on over!`,
  ],
  (i) => [`ভালো ${i[0]} আছে, দাদা!`, `Bhalo ${i[1]} achhe, dada!`, `Good ${i[2]} here, brother!`],
  (i) => [`${i[0]} খাবেন দিদি?`, `${i[1]} khaben didi?`, `Would you like ${i[2]}, sister?`],
  (i) => [
    `টাটকা ${i[0]}, একবার চেখে দেখুন।`,
    `Tatka ${i[1]}, ekbar chekhe dekhun.`,
    `Fresh ${i[2]}, give it a try.`,
  ],
  (i) => [
    `সেরা ${i[0]} এই পাড়ায়!`,
    `Shera ${i[1]} ei paray!`,
    `Best ${i[2]} in this neighbourhood!`,
  ],
];

// ---- Hindi tables: same order and length as the Bengali tables above, so ids line up. ----
type H = readonly [script: string, rom: string];
const hjoin = (parts: H[]): H => [
  parts.map((p) => p[0]).join(' '),
  parts.map((p) => p[1]).join(' '),
];

const ADDRESS_HI: H[] = [
  ['दादा', 'dada'],
  ['दीदी', 'didi'],
  ['चाचा', 'chacha'],
  ['भाई', 'bhai'],
  ['आंटी', 'aunty'],
  ['दोस्त', 'dost'],
];
const GREET_OPEN_HI: H[] = [
  ['अरे', 'Are'],
  ['सुनिए', 'Suniye'],
  ['इधर देखिए', 'Idhar dekhiye'],
  ['अरे वाह', 'Arre wah'],
  ['नमस्कार', 'Namaskar'],
];
const REMARKS_HI: H[] = [
  ['आज कितनी गर्मी है!', 'Aaj kitni garmi hai!'],
  ['लगता है बारिश होगी।', 'Lagta hai barish hogi.'],
  ['चाय पी ली?', 'Chai pi li?'],
  ['कहाँ चल दिए?', 'Kahan chal diye?'],
  ['ट्राम से जाएँगे क्या?', 'Tram se jayenge kya?'],
  ['भीड़ तो देखिए!', 'Bheed to dekhiye!'],
  ['शहर आज रौनक में है।', 'Shehar aaj raunak mein hai.'],
  ['थोड़ी गपशप करेंगे?', 'Thodi gapshap karenge?'],
  ['रास्ता जानते हैं न?', 'Raasta jaante hain na?'],
  ['खाना खाया?', 'Khana khaya?'],
  ['आज हवा बड़ी अच्छी है।', 'Aaj hawa badi acchi hai.'],
  ['कॉलेज स्ट्रीट की तरफ़ जा रहे हैं?', 'College Street ki taraf ja rahe hain?'],
  ['एक मिठाई खाएँगे?', 'Ek mithai khayenge?'],
  ['संभलकर जाइएगा, सड़क पर गाड़ियाँ हैं।', 'Sambhalkar jaiyega, sadak par gaadiyan hain.'],
  ['पूजा में अब ज़्यादा देर नहीं।', 'Pujo mein ab zyada der nahin.'],
  ['बाज़ार में हिलसा आ गया है।', 'Bazaar mein hilsa aa gaya hai.'],
  ['क्रिकेट की खबर सुनी?', 'Cricket ki khabar suni?'],
  ['आजकल हर चीज़ का दाम बढ़ गया है।', 'Aajkal har cheez ka daam badh gaya hai.'],
  ['मैदान की हवा खाकर आ रहे हैं?', 'Maidan ki hawa khakar aa rahe hain?'],
  ['उस मोड़ पर नया फुचकेवाला बैठा है।', 'Us mod par naya phuchkewala baitha hai.'],
];
const HORN_OPEN_HI: H[] = [
  ['अरे अरे', 'Are are'],
  ['बाप रे', 'Baap re'],
  ['ए', 'Ae'],
  ['रुकिए', 'Rukiye'],
  ['यह क्या तमाशा है', 'Yeh kya tamasha hai'],
];
const HORN_REMARK_HI: H[] = [
  ['हॉर्न बजाने से क्या होगा?', 'Horn bajane se kya hoga?'],
  ['देखकर चलाइए!', 'Dekhkar chalaiye!'],
  ['इतनी जल्दी किस बात की?', 'Itni jaldi kis baat ki?'],
  ['कान के पर्दे फट जाएँगे!', 'Kaan ke parde phat jayenge!'],
  ['धीरे चलिए!', 'Dheere chaliye!'],
  ['सड़क क्या आपकी अकेले की है?', 'Sadak kya aapki akele ki hai?'],
  ['ज़रा सब्र कीजिए!', 'Zara sabr kijiye!'],
  ['जाम मैंने तो नहीं लगाया!', 'Jam maine to nahin lagaya!'],
];
const ITEMS_HI: Record<string, H[]> = {
  'near-chai-stall': [
    ['चाय', 'chai'],
    ['कुल्हड़ की चाय', 'kulhad ki chai'],
    ['अदरक की चाय', 'adrak ki chai'],
    ['कड़क काली चाय', 'kadak kaali chai'],
  ],
  'near-sweet-shop': [
    ['रसगुल्ला', 'rasgulla'],
    ['संदेश', 'sandesh'],
    ['मिष्टी दोई', 'mishti doi'],
    ['पंतुआ', 'pantua'],
  ],
  'near-phuchka-stall': [
    ['फुचका', 'phuchka'],
    ['झालमुड़ी', 'jhalmuri'],
    ['घुघनी', 'ghugni'],
    ['आलू काबुली', 'aloo kabli'],
  ],
};
const CALLS_HI: ((i: H) => H)[] = [
  (i) => [`गरमागरम ${i[0]}! आइए!`, `Garamagaram ${i[1]}! Aaiye!`],
  (i) => [`बढ़िया ${i[0]} है, दादा!`, `Badhiya ${i[1]} hai, dada!`],
  (i) => [`${i[0]} खाएँगी दीदी?`, `${i[1]} khayengi didi?`],
  (i) => [`ताज़ा ${i[0]}, एक बार चखकर देखिए।`, `Taaza ${i[1]}, ek baar chakhkar dekhiye.`],
  (i) => [`पूरे मोहल्ले में सबसे बढ़िया ${i[0]}!`, `Poore mohalle mein sabse badhiya ${i[1]}!`],
];

function make(
  prefix: string,
  context: string,
  category: DialogueCategory,
  items: P[],
  hindi: H[],
): DialogueLine[] {
  return items.map((p, i) => ({
    id: `gen-${prefix}-${i}`,
    category,
    bengaliScript: p[0],
    romanised: p[1],
    hindiScript: hindi[i]![0],
    hindiRomanised: hindi[i]![1],
    englishMeaning: p[2],
    context: context as DialogueLine['context'],
    reviewed: false,
  }));
}

export function generateVariants(): DialogueLine[] {
  const out: DialogueLine[] = [];
  const greet: P[] = [];
  for (const o of GREET_OPEN)
    for (const a of ADDRESS) for (const r of REMARKS) greet.push(join([o, a, r]));
  const greetHi: H[] = [];
  for (const o of GREET_OPEN_HI)
    for (const a of ADDRESS_HI) for (const r of REMARKS_HI) greetHi.push(hjoin([o, a, r]));
  out.push(...make('near', 'player-near-npc', 'pedestrian-chatter', greet, greetHi));

  const horn: P[] = [];
  for (const o of HORN_OPEN)
    for (const a of ADDRESS) for (const r of HORN_REMARK) horn.push(join([o, a, r]));
  const hornHi: H[] = [];
  for (const o of HORN_OPEN_HI)
    for (const a of ADDRESS_HI) for (const r of HORN_REMARK_HI) hornHi.push(hjoin([o, a, r]));
  for (const ctx of ['horn-honked', 'near-miss', 'traffic-jam'])
    out.push(...make(ctx, ctx, 'traffic-reaction', horn, hornHi));

  for (const [ctx, items] of Object.entries(ITEMS)) {
    const calls: P[] = [];
    for (const it of items) for (const c of CALLS) calls.push(c(it));
    const callsHi: H[] = [];
    for (const it of ITEMS_HI[ctx]!) for (const c of CALLS_HI) callsHi.push(c(it));
    out.push(...make(ctx, ctx, 'shopkeeper', calls, callsHi));
  }
  return out;
}
