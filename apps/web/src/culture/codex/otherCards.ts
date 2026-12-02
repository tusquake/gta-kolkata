import type { CodexCard } from './cardTypes';

/** Transport, adda, festival and culture (people) cards. Landmark and food cards live elsewhere. */
export const OTHER_CARDS: CodexCard[] = [
  // ---- transport ----
  {
    id: 'tram',
    kind: 'transport',
    bengali: 'ট্রাম',
    english: 'Kolkata Tram',
    tags: ['tram', 'heritage', 'rails'],
    summary: {
      en: 'Trams have run in Kolkata since 1873, first pulled by horses and later powered by electricity. Kolkata is the only city in India with a working tram network. The slow, rattling ride is a nostalgic way to see the city.',
      bn: 'কলকাতায় ট্রাম চলছে ১৮৭৩ সাল থেকে, প্রথমে ঘোড়ায় টানা, পরে বিদ্যুতে। ভারতে কেবল কলকাতাতেই এখনও ট্রাম চলে। ধীরগতির, ঝমঝমে এই যাত্রা শহর দেখার এক নস্টালজিক উপায়।',
    },
  },
  {
    id: 'yellow-taxi',
    kind: 'transport',
    bengali: 'হলুদ ট্যাক্সি',
    english: 'Yellow Taxi',
    tags: ['taxi', 'iconic', 'street'],
    summary: {
      en: "The yellow taxi is one of the most recognisable sights of Kolkata's streets. Drivers know shortcuts through every lane, and a ride often comes with a friendly chat. Together with the Howrah Bridge it appears in countless photographs of the city.",
      bn: 'হলুদ ট্যাক্সি কলকাতার রাস্তার সবচেয়ে চেনা দৃশ্যগুলির একটি। চালকরা প্রতিটি গলির শর্টকাট জানেন, আর যাত্রায় প্রায়ই মিষ্টি গল্পও জোটে। হাওড়া ব্রিজের সঙ্গে শহরের অসংখ্য ছবিতে এটি দেখা যায়।',
    },
  },
  {
    id: 'hand-rickshaw',
    kind: 'transport',
    bengali: 'হাতে টানা রিকশা',
    english: 'Hand-pulled Rickshaw',
    tags: ['rickshaw', 'heritage', 'lanes'],
    summary: {
      en: "Hand-pulled rickshaws, locally called tana rickshaw, are a very old part of Kolkata's story. Today they survive in only a few areas and are among the last of their kind in the world. They are remembered with respect for the hard work of the pullers.",
      bn: 'হাতে টানা রিকশা, স্থানীয়ভাবে টানা রিকশা, কলকাতার গল্পের বহু পুরোনো অংশ। আজ কেবল কয়েকটি এলাকায় টিকে আছে, পৃথিবীতেও এমন রিকশা প্রায় শেষ। রিকশাচালকদের কঠিন পরিশ্রমের কথা শ্রদ্ধার সঙ্গে মনে রাখা হয়।',
    },
  },
  {
    id: 'ferry',
    kind: 'transport',
    bengali: 'গঙ্গার ফেরি',
    english: 'Hooghly Ferry',
    tags: ['ferry', 'river', 'hooghly'],
    summary: {
      en: 'Ferries carry people across the Hooghly between Kolkata and Howrah and to other ghats along the river. A short crossing gives a fine view of the bridges and the old ghats from the water. Many commuters use them every day.',
      bn: 'ফেরি কলকাতা ও হাওড়ার মধ্যে এবং নদীর অন্যান্য ঘাটে হুগলি পার করে। অল্প সময়ের পারাপারে জল থেকে সেতু আর পুরোনো ঘাটের সুন্দর দৃশ্য দেখা যায়। অনেক নিত্যযাত্রী প্রতিদিন ফেরি ব্যবহার করেন।',
    },
  },
  // ---- adda ----
  {
    id: 'adda',
    kind: 'adda',
    bengali: 'আড্ডা',
    english: 'Adda',
    tags: ['adda', 'conversation', 'friends'],
    summary: {
      en: 'Adda is the Bengali art of long, relaxed conversation among friends, with no fixed agenda. It can happen at a tea stall, a rooftop, a coffee house or a street corner. Topics range from poetry and football to films and food.',
      bn: 'আড্ডা হলো বন্ধুদের মধ্যে দীর্ঘ, অলস কথাবার্তার বাঙালি শিল্প, যার কোনো নির্দিষ্ট বিষয় থাকে না। চায়ের দোকান, ছাদ, কফি হাউস বা রাস্তার মোড়ে আড্ডা বসে। কবিতা, ফুটবল, সিনেমা, খাবার, সবই আলোচনায় আসে।',
    },
  },
  {
    id: 'college-street',
    kind: 'adda',
    bengali: 'কলেজ স্ট্রিট বইপাড়া',
    english: 'College Street Book Market',
    tags: ['books', 'boi-para', 'students'],
    summary: {
      en: 'College Street, known as Boi Para, is one of the largest second-hand book markets in the world. Shops and pavement stalls hold textbooks, rare old prints and novels. Students and readers can spend whole days browsing here.',
      bn: 'কলেজ স্ট্রিট, বইপাড়া নামে পরিচিত, বিশ্বের অন্যতম বৃহৎ পুরোনো বইয়ের বাজার। দোকান আর ফুটপাথের স্টলে পাঠ্যবই, দুর্লভ পুরোনো ছাপা বই আর উপন্যাস মেলে। ছাত্রছাত্রী আর পাঠকেরা এখানে সারাদিন কাটিয়ে দিতে পারেন।',
    },
  },
  // ---- festivals ----
  {
    id: 'durga-puja',
    kind: 'festival',
    bengali: 'দুর্গাপুজো',
    english: 'Durga Puja',
    tags: ['puja', 'unesco', 'autumn'],
    summary: {
      en: "Durga Puja is the biggest festival of Bengal, celebrated over five days from Shashthi to Dashami in autumn. It was inscribed on UNESCO's list of Intangible Cultural Heritage in 2021. The city lights up with pandals, new clothes, dhak drums and shared food.",
      bn: 'দুর্গাপুজো বাংলার সবচেয়ে বড় উৎসব, শরতে ষষ্ঠী থেকে দশমী পাঁচ দিন ধরে পালিত হয়। ২০২১ সালে ইউনেস্কোর অধরা সাংস্কৃতিক ঐতিহ্যের তালিকায় এটি স্থান পায়। প্যান্ডেল, নতুন জামা, ঢাকের বাজনা আর ভাগ করে খাওয়ায় শহর ঝলমল করে।',
    },
  },
  {
    id: 'mahalaya',
    kind: 'festival',
    bengali: 'মহালয়া',
    english: 'Mahalaya',
    tags: ['dawn', 'durga', 'radio'],
    summary: {
      en: 'Mahalaya marks the start of the Durga Puja season, about a week before Shashthi. Many families wake before dawn to listen to the traditional chanting on the radio. It also brings people to the river ghats for offerings to their ancestors.',
      bn: 'মহালয়া দুর্গাপুজোর মরসুমের শুরু, ষষ্ঠীর প্রায় এক সপ্তাহ আগে। অনেক পরিবার ভোরের আগে উঠে রেডিওতে ঐতিহ্যবাহী চণ্ডীপাঠ শোনে। এ দিনে পূর্বপুরুষদের উদ্দেশে তর্পণ করতে মানুষ নদীর ঘাটে যায়।',
    },
  },
  {
    id: 'poila-boishakh',
    kind: 'festival',
    bengali: 'পয়লা বৈশাখ',
    english: 'Poila Boishakh',
    tags: ['new-year', 'april', 'bengali'],
    summary: {
      en: 'Poila Boishakh is the Bengali New Year, celebrated in mid-April. People wear new clothes, visit family and eat festive food. Traders open new account books, a custom called halkhata, and offer sweets to customers.',
      bn: 'পয়লা বৈশাখ বাংলা নববর্ষ, এপ্রিলের মাঝামাঝি পালিত হয়। মানুষ নতুন জামা পরে, আত্মীয়দের সঙ্গে দেখা করে আর উৎসবের খাবার খায়। ব্যবসায়ীরা হালখাতা খোলেন, ক্রেতাদের মিষ্টি দেন।',
    },
  },
  {
    id: 'rath-yatra',
    kind: 'festival',
    bengali: 'রথযাত্রা',
    english: 'Rath Yatra',
    tags: ['chariot', 'monsoon', 'jagannath'],
    summary: {
      en: 'Rath Yatra is the festival of the chariot, held in June or July, when images of Jagannath, Balaram and Subhadra ride in a decorated chariot. Devotees pull the ropes of the chariot. Small chariot fairs with sweets and toys are held in many neighbourhoods.',
      bn: 'রথযাত্রা রথের উৎসব, জুন বা জুলাইয়ে হয়, যখন জগন্নাথ, বলরাম ও সুভদ্রা সাজানো রথে চড়েন। ভক্তরা রথের দড়ি টানেন। অনেক পাড়ায় মিষ্টি আর খেলনার ছোট রথের মেলা বসে।',
    },
  },
  {
    id: 'vishwakarma-puja',
    kind: 'festival',
    bengali: 'বিশ্বকর্মা পুজো',
    english: 'Vishwakarma Puja',
    tags: ['kites', 'september', 'workers'],
    summary: {
      en: 'Vishwakarma Puja is held on 17 September to honour the divine craftsman, worshipped by artisans, mechanics and factory workers. Tools and machines are cleaned and honoured. The sky fills with colourful kites on this day.',
      bn: 'বিশ্বকর্মা পুজো ১৭ সেপ্টেম্বর ঐশ্বরিক শিল্পী বিশ্বকর্মার সম্মানে হয়, কারিগর, মিস্ত্রি আর কারখানার কর্মীরা পুজো করেন। যন্ত্রপাতি পরিষ্কার করে পুজো করা হয়। এদিন আকাশ রঙিন ঘুড়িতে ভরে ওঠে।',
    },
  },
  {
    id: 'kali-puja',
    kind: 'festival',
    bengali: 'কালীপুজো ও দীপাবলি',
    english: 'Kali Puja and Diwali',
    tags: ['lights', 'diya', 'autumn'],
    summary: {
      en: 'Kali Puja is held on the new-moon night of the Bengali month of Kartik, on the same night as Diwali. Homes are lit with rows of clay lamps and candles, and many people pray to goddess Kali at night. Kalighat and Dakshineswar are especially busy.',
      bn: 'কালীপুজো কার্তিক মাসের অমাবস্যার রাতে হয়, দীপাবলির একই রাতে। ঘরে ঘরে মাটির প্রদীপ আর মোমবাতির সারি জ্বলে, অনেকে রাতে কালী মায়ের পুজো করেন। কালীঘাট ও দক্ষিণেশ্বরে বিশেষ ভিড় হয়।',
    },
  },
  {
    id: 'bhai-phonta',
    kind: 'festival',
    bengali: 'ভাইফোঁটা',
    english: 'Bhai Phonta',
    tags: ['siblings', 'family', 'november'],
    summary: {
      en: "Bhai Phonta is a festival of siblings, a few days after Kali Puja. Sisters put a dot of sandal paste on their brothers' foreheads and pray for their well-being, and brothers give gifts. A feast of sweets and home cooking follows.",
      bn: 'ভাইফোঁটা ভাই-বোনের উৎসব, কালীপুজোর কয়েক দিন পরে হয়। বোনেরা ভাইদের কপালে চন্দনের ফোঁটা দিয়ে মঙ্গল কামনা করে, ভাইরা উপহার দেয়। তারপর মিষ্টি আর ঘরোয়া রান্নার ভোজ।',
    },
  },
  {
    id: 'christmas',
    kind: 'festival',
    bengali: 'বড়দিন',
    english: 'Christmas',
    tags: ['park-street', 'lights', 'december'],
    summary: {
      en: 'Christmas, called Bor Din or the "big day", is celebrated by Christians and enjoyed by the whole city. Park Street glows with lights, bakeries sell plum cakes, and churches hold midnight services. Families stroll the streets to see the decorations.',
      bn: 'বড়দিন, অর্থাৎ বড় দিন, খ্রিস্টানরা পালন করেন আর গোটা শহর উপভোগ করে। পার্ক স্ট্রিট আলোয় ঝলমল করে, বেকারিতে প্লাম কেক বিক্রি হয়, গির্জায় মধ্যরাতের প্রার্থনা হয়। পরিবারেরা সাজসজ্জা দেখতে রাস্তায় বেড়ায়।',
    },
  },
  {
    id: 'new-year',
    kind: 'festival',
    bengali: 'ইংরেজি নববর্ষ',
    english: 'New Year',
    tags: ['december', 'party', 'park-street'],
    summary: {
      en: "On New Year's Eve, 31 December, the city stays awake to welcome the new year. Park Street and other streets fill with music, food and friends. Many families also go on picnics on 1 January.",
      bn: 'ইংরেজি নববর্ষের আগের রাতে, ৩১ ডিসেম্বর, শহর জেগে থাকে নতুন বছরকে স্বাগত জানাতে। পার্ক স্ট্রিট ও অন্যান্য রাস্তা গান, খাবার আর বন্ধুদের ভিড়ে ভরে ওঠে। অনেক পরিবার ১ জানুয়ারি পিকনিকেও যায়।',
    },
  },
  {
    id: 'saraswati-puja',
    kind: 'festival',
    bengali: 'সরস্বতী পুজো',
    english: 'Saraswati Puja',
    tags: ['learning', 'students', 'winter'],
    summary: {
      en: 'Saraswati Puja honours the goddess of learning, held in late January or early February at the start of spring. Students place their books before the goddess and wear yellow. Schools, colleges and neighbourhoods hold small pujas.',
      bn: 'সরস্বতী পুজো বিদ্যার দেবীর পুজো, জানুয়ারির শেষ বা ফেব্রুয়ারির শুরুতে বসন্তের আগমনে হয়। ছাত্রছাত্রীরা দেবীর পায়ে বই রাখে আর হলুদ জামা পরে। স্কুল, কলেজ আর পাড়ায় ছোট ছোট পুজো হয়।',
    },
  },
  {
    id: 'boi-mela',
    kind: 'festival',
    bengali: 'কলকাতা বইমেলা',
    english: 'Kolkata Boi Mela (Book Fair)',
    tags: ['books', 'winter', 'fair'],
    summary: {
      en: 'The Kolkata Book Fair has been held since 1976, usually from late January into February. It is among the largest book fairs in the world for general readers. Families spend whole days browsing stalls and enjoying snacks and cultural programmes.',
      bn: 'কলকাতা বইমেলা ১৯৭৬ সাল থেকে হয়ে আসছে, সাধারণত জানুয়ারির শেষ থেকে ফেব্রুয়ারি পর্যন্ত। সাধারণ পাঠকের জন্য এটি বিশ্বের বৃহত্তম বইমেলাগুলির একটি। পরিবার সারাদিন স্টল ঘুরে, খাবার খেয়ে আর অনুষ্ঠান দেখে কাটায়।',
    },
  },
  {
    id: 'rabindra-jayanti',
    kind: 'festival',
    bengali: 'রবীন্দ্র জয়ন্তী',
    english: 'Rabindra Jayanti',
    tags: ['tagore', 'poetry', 'may'],
    summary: {
      en: 'Rabindra Jayanti celebrates the birthday of Rabindranath Tagore on the 25th of the Bengali month of Boishakh, around 8 or 9 May. People sing his songs, recite his poems and stage his plays. Programmes are held at Rabindra Sadan and across the city.',
      bn: 'রবীন্দ্র জয়ন্তী বাংলা মাস বৈশাখের ২৫ তারিখ, ইংরেজি ৮ বা ৯ মে-র কাছাকাছি, রবীন্দ্রনাথ ঠাকুরের জন্মদিন উদযাপন করে। মানুষ তাঁর গান গায়, কবিতা আবৃত্তি করে, নাটক মঞ্চস্থ করে। রবীন্দ্র সদন ও শহরজুড়ে অনুষ্ঠান হয়।',
    },
  },
  {
    id: 'eid',
    kind: 'festival',
    bengali: 'ঈদ',
    english: 'Eid',
    tags: ['eid', 'community', 'feast'],
    summary: {
      en: "Eid al-Fitr is celebrated by Muslims at the end of Ramadan. People gather for prayer, wear new clothes and share meals and sweets with family and neighbours. Kolkata's biryani and sheer khurma are enjoyed by friends of every faith.",
      bn: 'রমজান শেষে মুসলমানরা ঈদুল ফিতর পালন করেন। মানুষ নামাজে জমায়েত হয়, নতুন পোশাক পরে, পরিবার ও প্রতিবেশীদের সঙ্গে খাবার আর মিষ্টি ভাগ করে নেয়। কলকাতার বিরিয়ানি আর শির খুরমা সব ধর্মের বন্ধুরাই উপভোগ করেন।',
    },
  },
  {
    id: 'iftar-nights',
    kind: 'festival',
    bengali: 'ইফতারের রাত',
    english: 'Iftar Nights',
    tags: ['ramadan', 'evening', 'food'],
    summary: {
      en: 'During Ramadan, Muslims fast from dawn to sunset and break the fast with iftar at dusk. Streets near mosques fill with stalls selling fruit, haleem, kebabs and sweets in the evening. It is a time of sharing and gratitude.',
      bn: 'রমজানে মুসলমানরা ভোর থেকে সূর্যাস্ত পর্যন্ত রোজা রাখেন এবং সন্ধ্যায় ইফতারে রোজা ভাঙেন। সন্ধ্যায় মসজিদের কাছাকাছি রাস্তায় ফল, হালিম, কাবাব আর মিষ্টির স্টল সাজে। এটি ভাগ করে নেওয়া আর কৃতজ্ঞতার সময়।',
    },
  },
  // ---- culture (people), short factual notes ----
  {
    id: 'tagore',
    kind: 'culture',
    bengali: 'রবীন্দ্রনাথ ঠাকুর',
    english: 'Rabindranath Tagore',
    tags: ['poet', 'nobel', 'music'],
    summary: {
      en: 'Rabindranath Tagore (1861-1941) was a Bengali poet, writer, composer and painter, born at Jorasanko in Kolkata. In 1913 he became the first non-European to win the Nobel Prize in Literature. He wrote thousands of songs known as Rabindra Sangeet and founded Visva-Bharati at Santiniketan.',
      bn: 'রবীন্দ্রনাথ ঠাকুর (১৮৬১-১৯৪১) ছিলেন বাঙালি কবি, লেখক, সুরকার ও চিত্রশিল্পী, কলকাতার জোড়াসাঁকোয় জন্ম। ১৯১৩ সালে তিনি সাহিত্যে নোবেল পুরস্কার পান, প্রথম অ-ইউরোপীয় হিসেবে। তিনি হাজার হাজার গান লিখেছেন, যা রবীন্দ্রসংগীত নামে পরিচিত, এবং শান্তিনিকেতনে বিশ্বভারতী প্রতিষ্ঠা করেন।',
    },
  },
  {
    id: 'nazrul',
    kind: 'culture',
    bengali: 'কাজী নজরুল ইসলাম',
    english: 'Kazi Nazrul Islam',
    tags: ['poet', 'music', 'literature'],
    summary: {
      en: 'Kazi Nazrul Islam (1899-1976) was a Bengali poet and musician, known as the "Rebel Poet" for his powerful verse. He composed thousands of songs known as Nazrul Geeti and wrote about love, humanity and harmony among people of all faiths. He is honoured in both India and Bangladesh.',
      bn: 'কাজী নজরুল ইসলাম (১৮৯৯-১৯৭৬) ছিলেন বাঙালি কবি ও সংগীতশিল্পী, তাঁর তেজস্বী কবিতার জন্য "বিদ্রোহী কবি" নামে পরিচিত। তিনি হাজার হাজার গান রচনা করেছেন, যা নজরুলগীতি নামে পরিচিত, আর প্রেম, মানবতা ও সব ধর্মের মানুষের মিলনের কথা লিখেছেন। ভারত ও বাংলাদেশ দুই দেশেই তিনি সম্মানিত।',
    },
  },
  {
    id: 'satyajit-ray',
    kind: 'culture',
    bengali: 'সত্যজিৎ রায়',
    english: 'Satyajit Ray',
    tags: ['film', 'writer', 'cinema'],
    summary: {
      en: 'Satyajit Ray (1921-1992) was a Kolkata filmmaker, writer and illustrator. His first film, Pather Panchali (1955), began the famous Apu trilogy and won worldwide praise. He also created the detective Feluda and the scientist Professor Shonku for young readers.',
      bn: 'সত্যজিৎ রায় (১৯২১-১৯৯২) ছিলেন কলকাতার চলচ্চিত্র পরিচালক, লেখক ও অঙ্কনশিল্পী। তাঁর প্রথম ছবি পথের পাঁচালী (১৯৫৫) বিখ্যাত অপু-ত্রয়ীর সূচনা করে এবং সারা বিশ্বে প্রশংসা পায়। কিশোর পাঠকদের জন্য তিনি গোয়েন্দা ফেলুদা আর বিজ্ঞানী প্রফেসর শঙ্কুকে সৃষ্টি করেছেন।',
    },
  },
  {
    id: 'vivekananda',
    kind: 'culture',
    bengali: 'স্বামী বিবেকানন্দ',
    english: 'Swami Vivekananda',
    tags: ['monk', 'belur-math', 'philosophy'],
    summary: {
      en: "Swami Vivekananda (1863-1902) was a monk born in Kolkata and a disciple of Sri Ramakrishna. He spoke at the World's Parliament of Religions in Chicago in 1893 and founded the Ramakrishna Mission in 1897. His message stressed service to people and respect for all faiths.",
      bn: 'স্বামী বিবেকানন্দ (১৮৬৩-১৯০২) কলকাতায় জন্মানো সন্ন্যাসী ও শ্রীরামকৃষ্ণের শিষ্য। ১৮৯৩ সালে শিকাগোর বিশ্বধর্ম মহাসভায় তিনি বক্তৃতা দেন এবং ১৮৯৭ সালে রামকৃষ্ণ মিশন প্রতিষ্ঠা করেন। তাঁর বাণীতে মানুষের সেবা আর সব ধর্মের প্রতি শ্রদ্ধার কথা ছিল।',
    },
  },
  {
    id: 'mother-teresa',
    kind: 'culture',
    bengali: 'মাদার টেরেসা',
    english: 'Mother Teresa',
    tags: ['charity', 'nobel-peace', 'service'],
    summary: {
      en: 'Mother Teresa (1910-1997) was born in Skopje and came to India in 1929, later making Kolkata her home. In 1950 she founded the Missionaries of Charity to care for the poor and the sick. She received the Nobel Peace Prize in 1979 and was declared a saint in 2016.',
      bn: 'মাদার টেরেসা (১৯১০-১৯৯৭) স্কোপিয়েতে জন্মান, ১৯২৯ সালে ভারতে আসেন এবং পরে কলকাতাকেই নিজের ঘর করেন। ১৯৫০ সালে তিনি দরিদ্র ও অসুস্থদের সেবার জন্য মিশনারিজ অফ চ্যারিটি প্রতিষ্ঠা করেন। ১৯৭৯ সালে নোবেল শান্তি পুরস্কার পান এবং ২০১৬ সালে সন্ত ঘোষিত হন।',
    },
  },
];
