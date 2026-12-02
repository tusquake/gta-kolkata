import { LANDMARK_BY_ID } from '../../world/landmarkIds';
import type { Bilingual } from '../types';
import type { CodexCard } from './cardTypes';

/**
 * Summaries for every landmark id in world/landmarkIds.ts. Names (bengali/english) come from the
 * registry so they cannot drift. Only widely documented facts are stated.
 */
const TEXT: Record<string, { tags: string[]; summary: Bilingual }> = {
  'victoria-memorial': {
    tags: ['maidan', 'museum', 'marble'],
    summary: {
      en: 'A grand white marble building set in wide gardens beside the Maidan. It opened in 1921 in memory of Queen Victoria and is now a museum of Kolkata and Indian history. Many families visit in the evening when the lawns and the dome glow.',
      bn: 'ময়দানের পাশে বিশাল বাগানের মাঝে সাদা মার্বেলের এক ভব্য ভবন। এটি ১৯২১ সালে রানি ভিক্টোরিয়ার স্মৃতিতে খোলা হয় এবং এখন কলকাতা ও ভারতের ইতিহাসের জাদুঘর। সন্ধেবেলা লন আর গম্বুজ আলোয় ঝলমল করে, অনেক পরিবার বেড়াতে আসে।',
    },
  },
  'howrah-bridge': {
    tags: ['bridge', 'hooghly', 'cantilever'],
    summary: {
      en: 'A steel cantilever bridge over the Hooghly river that links Kolkata with Howrah. It opened in 1943 and was later officially named Rabindra Setu. Its giant frame is held together by rivets, and it carries a huge crowd of people and vehicles every day.',
      bn: 'হুগলি নদীর ওপর ইস্পাতের ক্যান্টিলিভার সেতু, যা কলকাতাকে হাওড়ার সঙ্গে জুড়েছে। সেতুটি ১৯৪৩ সালে খোলে এবং পরে সরকারি নাম হয় রবীন্দ্র সেতু। এর বিশাল কাঠামো রিভেট দিয়ে জোড়া, আর রোজ অগণিত মানুষ ও গাড়ি এর ওপর দিয়ে যায়।',
    },
  },
  'eden-gardens': {
    tags: ['cricket', 'stadium', 'sport'],
    summary: {
      en: "One of the most famous cricket grounds in India, established in 1864. It is the home ground of the Bengal cricket team. The roar of a full crowd here is a big part of the city's sporting memory.",
      bn: 'ভারতের অন্যতম বিখ্যাত ক্রিকেট মাঠ, প্রতিষ্ঠা ১৮৬৪ সালে। এটি বাংলা ক্রিকেট দলের ঘরের মাঠ। ভরা গ্যালারির গর্জন এই শহরের খেলার স্মৃতির এক বড় অংশ।',
    },
  },
  'science-city': {
    tags: ['science', 'family', 'museum'],
    summary: {
      en: 'A large science centre opened in 1997, with hands-on exhibits, a space theatre and a science park. It is a favourite school-trip and family outing. It sits on the eastern side of the city.',
      bn: 'বিজ্ঞান শেখার বড় কেন্দ্র, খোলে ১৯৯৭ সালে, আছে হাতে-কলমে দেখার প্রদর্শনী, স্পেস থিয়েটার আর সায়েন্স পার্ক। স্কুলের শিক্ষামূলক ভ্রমণ আর পারিবারিক বেড়ানোর প্রিয় জায়গা। শহরের পূর্ব দিকে অবস্থিত।',
    },
  },
  'princep-ghat': {
    tags: ['ghat', 'hooghly', 'riverside'],
    summary: {
      en: 'A pillared riverside memorial on the Hooghly named for James Prinsep, a scholar who worked in the city. It was built in the 1840s in a classical style. Evening walks and boat views make it a calm spot near the Vidyasagar Setu.',
      bn: 'হুগলির তীরে থামওয়ালা এক স্মৃতিসৌধ, নাম রাখা হয়েছে এই শহরে কর্মরত পণ্ডিত জেমস প্রিন্সেপের নামে। এটি ১৮৪০-এর দশকে ধ্রুপদী ধাঁচে তৈরি। সন্ধ্যায় হাঁটা আর নদীর নৌকো দেখার জন্য শান্ত জায়গা।',
    },
  },
  'puja-pandals': {
    tags: ['durga-puja', 'art', 'festival'],
    summary: {
      en: 'Pandals are temporary, creatively themed structures built every year to house the Durga idols. Artists use bamboo, cloth, clay and lights to build everything from palaces to villages. Walking from pandal to pandal is a joyful tradition.',
      bn: 'প্যান্ডেল হলো প্রতি বছর দুর্গা প্রতিমার জন্য তৈরি অস্থায়ী, থিমভিত্তিক শিল্পকর্ম। শিল্পীরা বাঁশ, কাপড়, মাটি আর আলো দিয়ে প্রাসাদ থেকে গ্রাম পর্যন্ত গড়ে তোলেন। এক প্যান্ডেল থেকে আরেক প্যান্ডেলে ঘুরে বেড়ানো এক আনন্দের রীতি।',
    },
  },
  'birla-planetarium': {
    tags: ['science', 'stars', 'dome'],
    summary: {
      en: 'A planetarium that opened in the 1960s, where a domed theatre shows the night sky and space shows. It is one of the biggest planetariums in Asia. Generations of Kolkata children first learned about the stars here.',
      bn: 'বিংশ শতকের ষাটের দশকে খোলা প্ল্যানেটোরিয়াম, গম্বুজ-ঘরে রাতের আকাশ আর মহাকাশের শো দেখানো হয়। এটি এশিয়ার অন্যতম বড় প্ল্যানেটোরিয়াম। কলকাতার বহু প্রজন্মের শিশু এখানেই প্রথম তারা চিনেছে।',
    },
  },
  'st-pauls-cathedral': {
    tags: ['church', 'gothic', 'christian'],
    summary: {
      en: 'An Anglican cathedral in the Indo-Gothic style, consecrated in 1847, with a tall tower and stained glass. It stands near the Maidan and is a peaceful place, especially at Christmas when the city comes to see the lights nearby.',
      bn: 'ইন্দো-গথিক ধাঁচের অ্যাংলিকান ক্যাথিড্রাল, উৎসর্গ হয় ১৮৪৭ সালে, আছে উঁচু মিনার ও রঙিন কাচ। ময়দানের কাছে এই শান্ত গির্জা বড়দিনে বিশেষ উজ্জ্বল, তখন আশপাশের আলো দেখতে শহরের মানুষ আসে।',
    },
  },
  'marble-palace': {
    tags: ['mansion', 'art', 'heritage'],
    summary: {
      en: 'A large mansion in north Kolkata built in 1835 by the wealthy Mullick family. Its halls are filled with marble statues, mirrors, paintings and antiques. Visitors usually need permission to enter.',
      bn: 'উত্তর কলকাতায় ধনী মল্লিক পরিবারের তৈরি বিশাল অট্টালিকা, নির্মাণ ১৮৩৫ সালে। হলঘরগুলো মার্বেলের মূর্তি, আয়না, ছবি আর পুরোনো শিল্পসামগ্রীতে ভরা। ভেতরে ঢুকতে সাধারণত অনুমতি লাগে।',
    },
  },
  'jorasanko-thakurbari': {
    tags: ['tagore', 'museum', 'literature'],
    summary: {
      en: 'The ancestral home of the Tagore family in north Kolkata and the birthplace of Rabindranath Tagore. Today it houses a museum about the family, their art, music and writing. It is a place of pilgrimage for lovers of Bengali culture.',
      bn: 'উত্তর কলকাতায় ঠাকুর পরিবারের পৈতৃক বাড়ি, রবীন্দ্রনাথ ঠাকুরের জন্মস্থান। এখন এখানে পরিবারের শিল্প, গান ও সাহিত্য নিয়ে জাদুঘর আছে। বাংলা সংস্কৃতির অনুরাগীদের কাছে এটি এক তীর্থের মতো।',
    },
  },
  'dakshineswar-kali-temple': {
    tags: ['temple', 'hooghly', 'hindu'],
    summary: {
      en: 'A famous Kali temple on the east bank of the Hooghly, built in 1855 by Rani Rashmoni. Sri Ramakrishna Paramahamsa served here as a priest. Devotees come daily, and the riverside steps are always lively.',
      bn: 'হুগলির পূর্ব তীরে বিখ্যাত কালী মন্দির, ১৮৫৫ সালে রানি রাসমণি এটি নির্মাণ করেন। শ্রীরামকৃষ্ণ পরমহংস এখানে পুরোহিত ছিলেন। রোজ ভক্তরা আসেন, আর নদীর ঘাট সবসময় প্রাণবন্ত।',
    },
  },
  'belur-math': {
    tags: ['ramakrishna', 'vivekananda', 'hooghly'],
    summary: {
      en: 'The headquarters of the Ramakrishna Math and Mission, founded by Swami Vivekananda, on the west bank of the Hooghly. Its main temple blends motifs from several religious building traditions. The grounds are quiet and the riverside is lovely at dusk.',
      bn: 'স্বামী বিবেকানন্দ প্রতিষ্ঠিত রামকৃষ্ণ মঠ ও মিশনের সদর দপ্তর, হুগলির পশ্চিম তীরে। এর মূল মন্দিরে নানা ধর্মীয় স্থাপত্যরীতির ছাপ মিলিয়ে দেওয়া হয়েছে। প্রাঙ্গণ শান্ত, আর গোধূলিতে নদীর ধার ভারী সুন্দর।',
    },
  },
  'kalighat-temple': {
    tags: ['temple', 'kali', 'hindu'],
    summary: {
      en: "A very old and revered temple of the goddess Kali in south Kolkata, regarded as one of the Shakti Peethas. The city's name is often linked to this area. The lanes around it are full of flower sellers and sweet shops.",
      bn: 'দক্ষিণ কলকাতার অতি প্রাচীন ও শ্রদ্ধেয় কালী মন্দির, একে শক্তিপীঠের অন্যতম বলে মানা হয়। শহরের নামের সঙ্গে এই এলাকার যোগের কথা প্রায়ই বলা হয়। আশপাশের গলি ফুলওয়ালা আর মিষ্টির দোকানে ভরা।',
    },
  },
  'nakhoda-mosque': {
    tags: ['mosque', 'islamic', 'red-sandstone'],
    summary: {
      en: 'The largest mosque in Kolkata, built of red sandstone, with construction beginning in 1926. It is on Zakaria Street near the bustling Chitpur area. During Eid and Ramadan the surrounding streets fill with prayer, food and festive lights.',
      bn: 'কলকাতার সবচেয়ে বড় মসজিদ, লাল বেলেপাথরে তৈরি, নির্মাণ শুরু হয় ১৯২৬ সালে। জাকারিয়া স্ট্রিটে, ব্যস্ত চিৎপুর এলাকার কাছে। ঈদ ও রমজানে আশপাশের রাস্তা প্রার্থনা, খাবার আর উৎসবের আলোয় ভরে ওঠে।',
    },
  },
  'pareshnath-jain-temple': {
    tags: ['jain', 'temple', 'mirrorwork'],
    summary: {
      en: 'A richly decorated Jain temple in Belgachia, built in the 19th century, famous for its mirrors, coloured glass and mosaics. Its gardens have fountains and statues. It is a place of calm and peace.',
      bn: 'বেলগাছিয়ার সুসজ্জিত জৈন মন্দির, উনিশ শতকে তৈরি, আয়না, রঙিন কাচ আর মোজাইকের কাজের জন্য বিখ্যাত। বাগানে ঝরনা ও মূর্তি আছে। জায়গাটি শান্ত ও প্রশান্তিময়।',
    },
  },
  'armenian-church': {
    tags: ['church', 'armenian', 'heritage'],
    summary: {
      en: "The Armenian Church of Our Lady of Nazareth, built in 1724 in the old business quarter, is among the oldest churches in Kolkata. It reminds us that Armenian traders were part of the city's story for centuries.",
      bn: 'আর্মেনিয়ান চার্চ অফ আওয়ার লেডি অফ নাজারেথ, পুরোনো ব্যবসা-পাড়ায় ১৭২৪ সালে তৈরি, কলকাতার প্রাচীনতম গির্জাগুলির একটি। এটি মনে করায়, আর্মেনিয়ান ব্যবসায়ীরা বহু শতাব্দী ধরে এই শহরের গল্পের অংশ ছিলেন।',
    },
  },
  'mother-house': {
    tags: ['mother-teresa', 'charity', 'christian'],
    summary: {
      en: 'The headquarters of the Missionaries of Charity, the order founded by Mother Teresa in 1950. Her tomb is here and visitors come quietly to pay respects. The house is a symbol of service to people in need.',
      bn: 'মিশনারিজ অফ চ্যারিটির সদর দপ্তর, মাদার টেরেসা ১৯৫০ সালে এই সংঘ প্রতিষ্ঠা করেন। তাঁর সমাধি এখানেই, দর্শনার্থীরা নীরবে শ্রদ্ধা জানাতে আসেন। বাড়িটি অভাবী মানুষের সেবার প্রতীক।',
    },
  },
  'shahid-minar': {
    tags: ['maidan', 'monument', 'column'],
    summary: {
      en: 'A tall column on the Maidan, built in 1828 and originally called the Ochterlony Monument, later renamed Shahid Minar. It rises over the open green field and can be seen from far away.',
      bn: 'ময়দানে এক উঁচু স্তম্ভ, ১৮২৮ সালে তৈরি, আগে নাম ছিল অক্টারলোনি মনুমেন্ট, পরে নাম হয় শহিদ মিনার। খোলা সবুজ মাঠের ওপর মাথা তুলে দাঁড়িয়ে, অনেক দূর থেকে দেখা যায়।',
    },
  },
  'fort-william': {
    tags: ['fort', 'maidan', 'hooghly'],
    summary: {
      en: 'A large star-shaped fort on the east bank of the Hooghly, built in the late 18th century. It is still used by the Indian Army, so the public cannot freely enter. The surrounding Maidan was kept open as its field of view.',
      bn: 'হুগলির পূর্ব তীরে তারা-আকৃতির বিশাল দুর্গ, অষ্টাদশ শতকের শেষভাগে তৈরি। এখনও ভারতীয় সেনাবাহিনী এটি ব্যবহার করে, তাই সাধারণ মানুষ স্বাধীনভাবে ঢুকতে পারে না। চারপাশের ময়দান খোলা রাখা হয়েছিল দৃষ্টিসীমার জন্য।',
    },
  },
  'raj-bhavan': {
    tags: ['governor', 'neoclassical', 'heritage'],
    summary: {
      en: 'A grand neoclassical mansion built around 1800, long known as Government House. Today it is the official residence of the Governor of West Bengal. Its domed hall and gates are a landmark of the city centre.',
      bn: 'উনিশ শতকের গোড়ায় তৈরি নিওক্ল্যাসিক্যাল বিশাল ভবন, বহুদিন গভর্নমেন্ট হাউস নামে পরিচিত ছিল। এখন এটি পশ্চিমবঙ্গের রাজ্যপালের সরকারি বাসভবন। এর গম্বুজ-ঘর আর ফটক শহরের কেন্দ্রের এক পরিচিত চিহ্ন।',
    },
  },
  'writers-building': {
    tags: ['red-brick', 'heritage', 'dalhousie'],
    summary: {
      en: 'A long red building on BBD Bagh, begun in the 18th century as offices for the clerks called "writers" of the East India Company. The present building has tall columns and statues on its roof. It is one of the most photographed old buildings in the city.',
      bn: 'বিবাদী বাগে লম্বা লাল ভবন, অষ্টাদশ শতকে ইস্ট ইন্ডিয়া কোম্পানির "রাইটার" নামের কেরানিদের দপ্তর হিসেবে শুরু। বর্তমান ভবনে উঁচু থাম আর ছাদে মূর্তি আছে। শহরের সবচেয়ে বেশি ছবি-তোলা পুরোনো বাড়িগুলির একটি।',
    },
  },
  'general-post-office': {
    tags: ['dome', 'heritage', 'post'],
    summary: {
      en: 'A grand domed building at BBD Bagh, completed in the 1860s. It has served the city as its main post office for over 150 years. Its big dome and pillars rise above the old business district.',
      bn: 'বিবাদী বাগে বড় গম্বুজওয়ালা ভবন, সম্পূর্ণ হয় ১৮৬০-এর দশকে। দেড়শো বছরেরও বেশি সময় ধরে এটি শহরের প্রধান ডাকঘর। পুরোনো ব্যবসা-পাড়ার ওপর এর বিশাল গম্বুজ আর থাম মাথা তুলে আছে।',
    },
  },
  'calcutta-high-court': {
    tags: ['law', 'gothic', 'heritage'],
    summary: {
      en: 'One of the oldest high courts in India, established in 1862. Its red Gothic Revival building has a tall central tower and arched corridors. Lawyers in black coats are a familiar sight around it.',
      bn: 'ভারতের প্রাচীনতম হাইকোর্টগুলির একটি, প্রতিষ্ঠা ১৮৬২ সালে। লাল গথিক রিভাইভাল ভবনে আছে উঁচু মাঝের মিনার আর খিলানওয়ালা বারান্দা। কালো কোট পরা আইনজীবীদের আনাগোনা এখানে চেনা দৃশ্য।',
    },
  },
  'town-hall': {
    tags: ['neoclassical', 'heritage', 'civic'],
    summary: {
      en: 'A neoclassical hall with tall Doric columns, completed in 1813 for public meetings and events. It now houses a museum about the history of Kolkata. It stands in the old heart of the city.',
      bn: 'উঁচু ডোরিক থামওয়ালা নিওক্ল্যাসিক্যাল হল, ১৮১৩ সালে সম্পূর্ণ, জনসভা ও অনুষ্ঠানের জন্য। এখন এখানে কলকাতার ইতিহাসের জাদুঘর আছে। এটি শহরের পুরোনো কেন্দ্রস্থলে অবস্থিত।',
    },
  },
  'rabindra-sadan': {
    tags: ['theatre', 'music', 'tagore'],
    summary: {
      en: "A large auditorium opened in 1961 and named in honour of Rabindranath Tagore. Plays, music, dance and recitals are staged here throughout the year. It is the heart of the city's cultural evenings.",
      bn: 'রবীন্দ্রনাথ ঠাকুরের নামে ১৯৬১ সালে খোলা বড় প্রেক্ষাগৃহ। সারা বছর এখানে নাটক, গান, নাচ আর আবৃত্তির অনুষ্ঠান হয়। শহরের সাংস্কৃতিক সন্ধ্যার প্রাণকেন্দ্র।',
    },
  },
  nandan: {
    tags: ['film', 'cinema', 'culture'],
    summary: {
      en: 'A film centre that screens classic and world cinema and hosts the Kolkata International Film Festival. Its campus is a meeting place for film lovers, students and friends. It stands close to Rabindra Sadan.',
      bn: 'চলচ্চিত্র কেন্দ্র, যেখানে ক্লাসিক ও বিশ্বের সিনেমা দেখানো হয় আর কলকাতা আন্তর্জাতিক চলচ্চিত্র উৎসব হয়। এর চত্বর সিনেমাপ্রেমী, ছাত্রছাত্রী আর বন্ধুদের আড্ডার জায়গা। রবীন্দ্র সদনের কাছেই।',
    },
  },
  'academy-of-fine-arts': {
    tags: ['art', 'gallery', 'culture'],
    summary: {
      en: 'An art gallery and cultural institution founded in 1933, with a museum of paintings and sculptures and halls for exhibitions. It sits on Cathedral Road near the Maidan. Art lovers visit often, especially in winter.',
      bn: 'চিত্র ও ভাস্কর্যের জাদুঘর আর প্রদর্শনী-হলসহ শিল্প ও সংস্কৃতি প্রতিষ্ঠান, প্রতিষ্ঠা ১৯৩৩ সালে। ময়দানের কাছে ক্যাথিড্রাল রোডে অবস্থিত। শিল্পপ্রেমীরা প্রায়ই আসেন, বিশেষত শীতে।',
    },
  },
  'indian-museum': {
    tags: ['museum', 'history', 'heritage'],
    summary: {
      en: 'Founded in 1814, it is the oldest and one of the largest museums in India. Its collections include art, archaeology, fossils and natural history. The grand white building is on Chowringhee Road.',
      bn: 'প্রতিষ্ঠা ১৮১৪ সালে, ভারতের সবচেয়ে প্রাচীন ও অন্যতম বৃহৎ জাদুঘর। সংগ্রহে আছে শিল্প, প্রত্নতত্ত্ব, জীবাশ্ম আর প্রাকৃতিক ইতিহাস। বিশাল সাদা ভবনটি চৌরঙ্গী রোডে।',
    },
  },
  'sealdah-station': {
    tags: ['railway', 'commuters', 'east'],
    summary: {
      en: 'One of the busiest railway stations in India, serving huge numbers of daily commuters from the suburbs. Platforms bustle from early morning with workers, vendors and travellers. It sits on the eastern side of the city centre.',
      bn: 'ভারতের অন্যতম ব্যস্ত রেলস্টেশন, শহরতলি থেকে প্রতিদিন অগণিত নিত্যযাত্রী এখানে আসেন। ভোর থেকেই প্ল্যাটফর্মে কর্মজীবী, ফেরিওয়ালা আর যাত্রীদের ভিড়। শহরের কেন্দ্রের পূর্ব দিকে অবস্থিত।',
    },
  },
  'howrah-station': {
    tags: ['railway', 'heritage', 'west-bank'],
    summary: {
      en: 'One of the oldest and busiest railway stations in India, opened in 1854 on the west bank of the Hooghly. Its red-brick building is an icon of the city. Long-distance trains arrive here from across the country.',
      bn: 'ভারতের প্রাচীনতম ও ব্যস্ততম রেলস্টেশনগুলির একটি, ১৮৫৪ সালে হুগলির পশ্চিম তীরে খোলে। লাল ইটের ভবনটি শহরের পরিচয়-চিহ্ন। দেশের নানা প্রান্ত থেকে দূরপাল্লার ট্রেন এখানে আসে।',
    },
  },
  'vidyasagar-setu': {
    tags: ['bridge', 'cable-stayed', 'hooghly'],
    summary: {
      en: 'A cable-stayed bridge over the Hooghly that opened in 1992, also called the Second Hooghly Bridge. It is named after the educator and social reformer Ishwar Chandra Vidyasagar. Its tall pylons and cables glow at night.',
      bn: 'হুগলির ওপর কেবল-স্টেড সেতু, খোলে ১৯৯২ সালে, দ্বিতীয় হুগলি সেতু নামেও পরিচিত। শিক্ষাবিদ ও সমাজসংস্কারক ঈশ্বরচন্দ্র বিদ্যাসাগরের নামে এর নাম। রাতে এর উঁচু স্তম্ভ ও তার আলোয় ঝলমল করে।',
    },
  },
  'millennium-park': {
    tags: ['park', 'riverside', 'evening'],
    summary: {
      en: 'A landscaped riverside park on Strand Road, next to the Hooghly. Families and friends come for evening walks, fresh breeze and views of the river and the bridge. Boats and ferries pass by.',
      bn: 'স্ট্র্যান্ড রোডে হুগলির পাশে সাজানো নদীতীরের পার্ক। পরিবার আর বন্ধুরা সন্ধেবেলা হাঁটতে, নদীর হাওয়া খেতে আর সেতু ও নদীর দৃশ্য দেখতে আসে। নৌকো ও ফেরি পাশ দিয়ে যায়।',
    },
  },
  'mullick-ghat': {
    tags: ['flowers', 'market', 'hooghly'],
    summary: {
      en: 'A large and famous wholesale flower market by the river, next to Howrah Bridge. Marigolds, roses and garlands are sold from before dawn. It is busiest before festivals and pujas.',
      bn: 'নদীর ধারে, হাওড়া ব্রিজের পাশে বিশাল ও বিখ্যাত ফুলের পাইকারি বাজার। ভোর হওয়ার আগে থেকেই গাঁদা, গোলাপ আর মালা বিক্রি হয়। উৎসব ও পুজোর আগে সবচেয়ে ব্যস্ত।',
    },
  },
  kumartuli: {
    tags: ['clay', 'idols', 'artisans'],
    summary: {
      en: "The traditional potters' quarter of north Kolkata, where artisans craft clay idols of Durga and other deities. In the months before Durga Puja the lanes are full of straw frames and half-painted idols. Idols are sent from here around the world.",
      bn: 'উত্তর কলকাতার ঐতিহ্যবাহী কুমোরপাড়া, যেখানে শিল্পীরা দুর্গা ও অন্যান্য দেবদেবীর মাটির প্রতিমা গড়েন। দুর্গাপুজোর কয়েক মাস আগে গলি ভরে ওঠে খড়ের কাঠামো আর আধরঙা প্রতিমায়। এখান থেকে প্রতিমা দেশ-বিদেশে যায়।',
    },
  },
  'hogg-market': {
    tags: ['market', 'shopping', 'clock-tower'],
    summary: {
      en: 'Also called New Market, this red-brick covered market opened in 1874 and is named after Sir Stuart Hogg. Its Gothic clock tower is well known. Shoppers come for clothes, sweets, gifts and bakery items.',
      bn: 'নিউ মার্কেট নামেও পরিচিত, লাল ইটের ঢাকা বাজারটি ১৮৭৪ সালে খোলে, নাম স্যার স্টুয়ার্ট হগের নামে। এর গথিক ঘড়ি-মিনার সুপরিচিত। পোশাক, মিষ্টি, উপহার আর বেকারির জিনিস কিনতে ক্রেতারা আসেন।',
    },
  },
  'coffee-house': {
    tags: ['adda', 'college-street', 'students'],
    summary: {
      en: 'A famous coffee house on College Street, in business since the 1940s, where students, writers and thinkers meet for adda over coffee and snacks. Its high-ceilinged hall on the upper floor has hosted decades of conversation.',
      bn: 'কলেজ স্ট্রিটের বিখ্যাত কফি হাউস, ১৯৪০-এর দশক থেকে চালু, যেখানে ছাত্রছাত্রী, লেখক আর চিন্তাশীলরা কফি ও টুকিটাকি খেতে খেতে আড্ডা দেন। দোতলার উঁচু সিলিংয়ের হলঘরে দশকের পর দশক ধরে কথোপকথন চলছে।',
    },
  },
  'presidency-senate-house': {
    tags: ['university', 'college-street', 'education'],
    summary: {
      en: "Presidency University began in 1817 as Hindu College and is among the oldest modern colleges in India. Nearby is the Senate House of the University of Calcutta, founded in 1857. Together they anchor College Street's centuries of learning.",
      bn: 'প্রেসিডেন্সি বিশ্ববিদ্যালয় ১৮১৭ সালে হিন্দু কলেজ হিসেবে শুরু, ভারতের প্রাচীনতম আধুনিক কলেজগুলির একটি। কাছেই কলকাতা বিশ্ববিদ্যালয়ের সেনেট হাউস, প্রতিষ্ঠা ১৮৫৭ সালে। দুটি মিলে কলেজ স্ট্রিটের শত শত বছরের বিদ্যাচর্চার কেন্দ্র।',
    },
  },
  'alipore-zoo-gate': {
    tags: ['zoo', 'family', 'animals'],
    summary: {
      en: 'The entrance to Alipore Zoological Garden, one of the oldest zoos in India, opened in 1876. Families come to see birds, big cats, reptiles and more. It is a favourite winter picnic spot.',
      bn: 'আলিপুর চিড়িয়াখানার প্রবেশদ্বার, ভারতের প্রাচীনতম চিড়িয়াখানাগুলির একটি, খোলে ১৮৭৬ সালে। পরিবারেরা পাখি, বড় বিড়াল, সরীসৃপ আর আরও অনেক প্রাণী দেখতে আসে। শীতকালের পিকনিকের প্রিয় জায়গা।',
    },
  },
  'great-banyan': {
    tags: ['botanical-garden', 'tree', 'nature'],
    summary: {
      en: 'A huge banyan tree in the Acharya Jagadish Chandra Bose Indian Botanic Garden in Howrah, roughly 250 years old. Its many aerial roots form a giant canopy that is among the widest of any tree in the world. It is a peaceful picnic spot.',
      bn: 'হাওড়ার আচার্য জগদীশচন্দ্র বসু ভারতীয় উদ্ভিদ উদ্যানের বিশাল বটগাছ, বয়স প্রায় আড়াইশো বছর। অসংখ্য ঝুরি মিলে গড়ে তোলা এর বিশাল ছাউনি পৃথিবীর সবচেয়ে বিস্তৃত গাছের ছাউনিগুলির একটি। শান্ত পিকনিকের জায়গা।',
    },
  },
  'eco-park': {
    tags: ['park', 'new-town', 'nature'],
    summary: {
      en: 'A large urban park in New Town with a big lake, gardens, cycling paths and open lawns. Families and friends come for walks, boating and picnics. It shows the modern, green side of Kolkata.',
      bn: 'নিউ টাউনে বিশাল জলাশয়, বাগান, সাইকেল পথ আর খোলা লনসহ এক বড় শহুরে পার্ক। পরিবার আর বন্ধুরা হাঁটতে, নৌকোয় চড়তে আর পিকনিক করতে আসে। কলকাতার আধুনিক, সবুজ রূপের পরিচয়।',
    },
  },
  'rabindra-sarobar': {
    tags: ['lake', 'park', 'south-kolkata'],
    summary: {
      en: 'A large lake in south Kolkata surrounded by trees and walking paths, named in honour of Rabindranath Tagore. Early-morning walkers, rowers and bird watchers love it. It is often called the lungs of the south of the city.',
      bn: 'দক্ষিণ কলকাতায় গাছপালা আর হাঁটার পথে ঘেরা বিশাল জলাশয়, রবীন্দ্রনাথ ঠাকুরের নামে নামকরণ। ভোরের হাঁটাচলা, নৌকা চালানো আর পাখি দেখার জন্য প্রিয়। একে প্রায়ই দক্ষিণ শহরের ফুসফুস বলা হয়।',
    },
  },
  'tangra-chinatown': {
    tags: ['chinese', 'food', 'community'],
    summary: {
      en: "A neighbourhood in east Kolkata linked to the city's Chinese-Indian community, famous for Indo-Chinese food. Chilli chicken, noodles and momos are local favourites. At Chinese New Year the area is bright with lanterns.",
      bn: 'পূর্ব কলকাতার এক পাড়া, শহরের চীনা-ভারতীয় সম্প্রদায়ের সঙ্গে যুক্ত, ইন্দো-চাইনিজ খাবারের জন্য বিখ্যাত। চিলি চিকেন, নুডলস আর মোমো স্থানীয়দের পছন্দ। চীনা নববর্ষে এলাকা লণ্ঠনের আলোয় রঙিন হয়।',
    },
  },
  'gariahat-crossing': {
    tags: ['shopping', 'south-kolkata', 'market'],
    summary: {
      en: 'A busy crossing in south Kolkata famous for street shopping, with stalls selling sarees, jewellery, bags and household goods. It is especially crowded before the festival season. Chaat and sweets are never far away.',
      bn: 'দক্ষিণ কলকাতার ব্যস্ত মোড়, রাস্তার কেনাকাটার জন্য বিখ্যাত, শাড়ি, গয়না, ব্যাগ আর ঘরের জিনিসের দোকানে ভরা। উৎসবের আগে বিশেষ ভিড় হয়। চাট আর মিষ্টি কাছেই মেলে।',
    },
  },
  'shyambazar-crossing': {
    tags: ['north-kolkata', 'junction', 'crossing'],
    summary: {
      en: 'A famous five-way junction in north Kolkata where five roads meet around a round island. It is a well-known meeting point and a gateway to the old north of the city. Its name means the five-headed crossing.',
      bn: 'উত্তর কলকাতার বিখ্যাত পাঁচমাথার মোড়, যেখানে গোল চত্বরকে ঘিরে পাঁচটি রাস্তা মিশেছে। এটি জনপ্রিয় দেখা-করার জায়গা এবং পুরোনো উত্তর কলকাতার প্রবেশপথ। নামেই আছে পাঁচ মাথার মোড়।',
    },
  },
  'dhakuria-rowing': {
    tags: ['lake', 'rowing', 'sport'],
    summary: {
      en: 'The lake at Dhakuria, part of Rabindra Sarobar, is a well-known spot for rowing clubs and early morning training. Mist on the water at sunrise is a lovely sight. It is a peaceful place to watch the sunrise.',
      bn: 'ঢাকুরিয়ার লেক, রবীন্দ্র সরোবরের অংশ, রোয়িং ক্লাব আর ভোরের অনুশীলনের জন্য সুপরিচিত। সূর্যোদয়ে জলের ওপর কুয়াশা ভারী সুন্দর দৃশ্য। সূর্যোদয় দেখার জন্য শান্ত জায়গা।',
    },
  },
  'metro-station': {
    tags: ['metro', 'transport', 'history'],
    summary: {
      en: 'Kolkata Metro is the oldest metro in India. The first stretch, from Esplanade to Bhowanipore, opened on 24 October 1984. Today it carries many commuters quickly beneath busy roads, and its stations are a cool refuge on hot days.',
      bn: 'কলকাতা মেট্রো ভারতের প্রাচীনতম মেট্রো। প্রথম অংশ, এসপ্ল্যানেড থেকে ভবানীপুর, ১৯৮৪ সালের ২৪ অক্টোবর চালু হয়। আজ এটি ব্যস্ত রাস্তার নিচ দিয়ে বহু যাত্রীকে দ্রুত পৌঁছে দেয়, আর গরমের দিনে স্টেশনগুলো ঠান্ডা আশ্রয়।',
    },
  },
};

export const LANDMARK_CARDS: CodexCard[] = Object.entries(LANDMARK_BY_ID).map(([id, info]) => {
  const t = TEXT[id];
  return {
    id,
    kind: 'landmark' as const,
    bengali: info.bengali,
    english: info.english,
    summary: t?.summary ?? {
      en: `${info.english} is one of the places to discover in Kolkata.`,
      bn: `${info.bengali} কলকাতার দেখার মতো জায়গাগুলির একটি।`,
    },
    tags: t?.tags ?? [],
  };
});

/** Ids of landmarks that have hand-written text (a test asserts this covers every landmark). */
export const LANDMARK_TEXT_IDS = Object.keys(TEXT);
