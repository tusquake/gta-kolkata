import type { Bilingual } from '../types';

export type CounterId =
  | 'landmarks'
  | 'foods'
  | 'pandals'
  | 'chai'
  | 'books'
  | 'bridgeCrossings'
  | 'trams'
  | 'metro'
  | 'ferry'
  | 'photos'
  | 'festivals'
  | 'addas'
  | 'fuchka'
  | 'sweets'
  | 'rickshaw'
  | 'taxi'
  | 'kites'
  | 'rainMinutes'
  | 'missions';

export const COUNTER_IDS: CounterId[] = [
  'landmarks',
  'foods',
  'pandals',
  'chai',
  'books',
  'bridgeCrossings',
  'trams',
  'metro',
  'ferry',
  'photos',
  'festivals',
  'addas',
  'fuchka',
  'sweets',
  'rickshaw',
  'taxi',
  'kites',
  'rainMinutes',
  'missions',
];

export interface AchievementDef {
  id: string;
  bengali: string;
  english: string;
  description: Bilingual;
  /** If set, unlocks automatically when `counter` reaches `threshold`. Otherwise unlock manually. */
  counter?: CounterId;
  threshold?: number;
}

const c = (
  id: string,
  bengali: string,
  english: string,
  bn: string,
  en: string,
  counter?: CounterId,
  threshold?: number,
): AchievementDef => ({
  id,
  bengali,
  english,
  description: { bn, en },
  ...(counter ? { counter, threshold: threshold ?? 1 } : {}),
});

/** Pran-er Kotha: the achievement list. */
export const ACHIEVEMENTS: AchievementDef[] = [
  c(
    'explorer-10',
    'নতুন পথিক',
    'New Wayfarer',
    'কলকাতার ১০টি জায়গা খুঁজে পাও।',
    'Discover 10 landmarks.',
    'landmarks',
    10,
  ),
  c(
    'explorer-25',
    'পাকা পর্যটক',
    'Seasoned Explorer',
    'কলকাতার ২৫টি জায়গা খুঁজে পাও।',
    'Discover 25 landmarks.',
    'landmarks',
    25,
  ),
  c(
    'explorer-45',
    'কলকাতা-দর্শন',
    'Kolkata Darshan',
    'সবকটি ৪৫টি জায়গা দেখে ফেলো।',
    'Discover all 45 landmarks.',
    'landmarks',
    45,
  ),
  c(
    'food-trail',
    'খাদ্যরসিক',
    'Food Trail',
    '১৫ রকম আলাদা বাঙালি খাবার চেখে দেখো।',
    'Taste 15 different Bengali foods.',
    'foods',
    15,
  ),
  c(
    'pandal-parikrama',
    'প্যান্ডেল পরিক্রমা',
    'Pandal Parikrama',
    'পুজোয় ৫টি প্যান্ডেল ঘুরে দেখো।',
    'Visit 5 pandals during Durga Puja.',
    'pandals',
    5,
  ),
  c(
    'cha-premi',
    'চা-প্রেমী',
    'Cha Premi',
    '১০ ভাঁড় চা খাও।',
    'Drink 10 clay cups of cha.',
    'chai',
    10,
  ),
  c(
    'boi-pagol',
    'বই-পাগল',
    'Boi Pagol',
    'বইপাড়া বা বইমেলার ৫টি স্টলে বই ঘেঁটে দেখো।',
    'Browse 5 book stalls at College Street or the Boi Mela.',
    'books',
    5,
  ),
  c(
    'howrah-bridge-bondhu',
    'হাওড়া ব্রিজের বন্ধু',
    'Friend of Howrah Bridge',
    'হাওড়া ব্রিজ ৫ বার পার হও।',
    'Cross Howrah Bridge 5 times.',
    'bridgeCrossings',
    5,
  ),
  c(
    'tram-rider',
    'ট্রামযাত্রী',
    'Tram Rider',
    '৩ বার ট্রামে চড়ো।',
    'Ride the tram 3 times.',
    'trams',
    3,
  ),
  c(
    'metro-explorer',
    'মেট্রো অভিযাত্রী',
    'Metro Explorer',
    '৩ বার মেট্রোতে চড়ো।',
    'Ride the Metro 3 times.',
    'metro',
    3,
  ),
  c(
    'ferry-captain',
    'ফেরির কাপ্তান',
    'Ferry Captain',
    'ফেরিতে ৩ বার গঙ্গা পার হও।',
    'Cross the Hooghly by ferry 3 times.',
    'ferry',
    3,
  ),
  c(
    'photographer',
    'ফটোগ্রাফার',
    'Photographer',
    'শহরের ১০টি ছবি তোলো।',
    'Take 10 photos around the city.',
    'photos',
    10,
  ),
  c(
    'careful-driver',
    'সাবধানী চালক',
    'Careful Driver',
    'একটি অভিযান শেষ করো, একবারও ধাক্কা না লাগিয়ে।',
    'Finish a mission without a single crash.',
  ),
  c(
    'thakuma-r-priyo',
    'ঠাকুমার প্রিয়',
    "Thakuma's Favourite",
    'গল্পটা শেষ পর্যন্ত শেষ করো।',
    'Finish the story.',
  ),
  c(
    'festival-lover',
    'উৎসবপ্রিয়',
    'Festival Lover',
    '৫টি আলাদা উৎসবে যোগ দাও।',
    'Take part in 5 different festivals.',
    'festivals',
    5,
  ),
  c('adda-master', 'আড্ডাবাজ', 'Adda Master', '৫টি আড্ডায় বসো।', 'Join 5 addas.', 'addas', 5),
  c(
    'fuchka-champion',
    'ফুচকা চ্যাম্পিয়ন',
    'Fuchka Champion',
    '১০ প্লেট ফুচকা খাও।',
    'Eat 10 plates of fuchka.',
    'fuchka',
    10,
  ),
  c('mishti-mukh', 'মিষ্টিমুখ', 'Mishti Mukh', '১০টি মিষ্টি খাও।', 'Eat 10 sweets.', 'sweets', 10),
  c(
    'borsha-ilish',
    'বর্ষার ইলিশ',
    'Monsoon Ilish',
    'বর্ষায় ইলিশ ভাপা খাও।',
    'Eat ilish bhapa in the monsoon.',
  ),
  c(
    'sheet-nolen-gur',
    'শীতের নলেন গুড়',
    'Winter Nolen Gur',
    'শীতে নলেন গুড়ের আইসক্রিম খাও।',
    'Eat nolen gur ice-cream in winter.',
  ),
  c(
    'rickshaw-sowari',
    'রিকশার সওয়ারি',
    'Rickshaw Rider',
    '৩ বার রিকশায় চড়ো।',
    'Take 3 rickshaw rides.',
    'rickshaw',
    3,
  ),
  c(
    'yellow-taxi-regular',
    'হলুদ ট্যাক্সির যাত্রী',
    'Yellow Taxi Regular',
    '৫ বার হলুদ ট্যাক্সিতে চড়ো।',
    'Take 5 yellow taxi rides.',
    'taxi',
    5,
  ),
  c(
    'mahalaya-dawn',
    'মহালয়ার ভোর',
    'Mahalaya Dawn',
    'মহালয়ার ভোরে জেগে থাকো।',
    'Be awake for the dawn of Mahalaya.',
  ),
  c(
    'sindoor-khela-witness',
    'সিঁদুর খেলার সাক্ষী',
    'Sindoor Khela Witness',
    'দশমীর সিঁদুর খেলা দেখো।',
    'Watch the sindoor khela on Dashami.',
  ),
  c(
    'dhunuchi-dancer',
    'ধুনুচি নাচিয়ে',
    'Dhunuchi Dancer',
    'সন্ধ্যারতিতে ধুনুচি নাচে যোগ দাও।',
    'Join the dhunuchi dance at the evening aarti.',
  ),
  c(
    'kite-flyer',
    'ঘুড়িবাজ',
    'Kite Flyer',
    'বিশ্বকর্মা পুজোয় ৫টি ঘুড়ি ওড়াও।',
    'Fly 5 kites on Vishwakarma Puja.',
    'kites',
    5,
  ),
  c(
    'kumartuli-bondhu',
    'কুমারটুলির বন্ধু',
    'Friend of Kumartuli',
    'কুমারটুলিতে প্রতিমা গড়া দেখো।',
    'Watch idols being made at Kumartuli.',
  ),
  c(
    'rain-walker',
    'বৃষ্টিবিলাসী',
    'Rain Walker',
    'বর্ষায় মোট ৫ মিনিট বৃষ্টিতে হাঁটো।',
    'Walk a total of 5 minutes in the monsoon rain.',
    'rainMinutes',
    5,
  ),
  c(
    'coffee-house-regular',
    'কফি হাউসের নিয়মিত',
    'Coffee House Regular',
    'কফি হাউসে আড্ডা দিতে যাও।',
    'Visit the Coffee House for a long adda.',
  ),
  c(
    'rabindra-premi',
    'রবীন্দ্রপ্রেমী',
    'Rabindra Premi',
    'জোড়াসাঁকো, রবীন্দ্র সদন ও রবীন্দ্র সরোবর ঘুরে দেখো।',
    'Visit Jorasanko, Rabindra Sadan and Rabindra Sarobar.',
  ),
  c(
    'christmas-park-street',
    'পার্ক স্ট্রিটের বড়দিন',
    'Park Street Christmas',
    'বড়দিনে পার্ক স্ট্রিটের আলো দেখো।',
    'See the Park Street lights at Christmas.',
  ),
  c(
    'poila-boishakh-halkhata',
    'নববর্ষের হালখাতা',
    'Halkhata on Poila Boishakh',
    'পয়লা বৈশাখে মিষ্টি নিয়ে হালখাতায় যাও।',
    'Visit a shop for halkhata on Poila Boishakh.',
  ),
  c(
    'first-mission',
    'প্রথম অভিযান',
    'First Mission',
    'প্রথম অভিযান শেষ করো।',
    'Complete your first mission.',
    'missions',
    1,
  ),
  c(
    'mission-veteran',
    'অভিজ্ঞ অভিযাত্রী',
    'Mission Veteran',
    '৫টি অভিযান শেষ করো।',
    'Complete 5 missions.',
    'missions',
    5,
  ),
  c(
    'raater-shohor-complete',
    'রাতের রাজা',
    'Raater Raja',
    'রাতের শহর কাহিনি শেষ করো।',
    'Finish the Raater Shohor (Night City) story.',
  ),
  c(
    'foodie-of-kolkata',
    'কলকাতার খাদ্যরসিক',
    'Foodie of Kolkata',
    'আটটি পদের সেরা ঠিকানায় গিয়ে চেখে দেখো।',
    'Taste all 8 street dishes at their specialist spots.',
  ),
  c(
    'itihas-pothik',
    'ইতিহাসের পথিক',
    'History Wayfarer',
    'দশটি ঐতিহাসিক জায়গা ক্রমানুসারে ঘুরে দেখো।',
    'Complete the ten-stop local history trail.',
  ),
  c(
    'bhasan-sathi',
    'বিসর্জনের সঙ্গী',
    'Bisarjan Companion',
    'দশমীর সন্ধ্যায় প্রতিমার শোভাযাত্রার সঙ্গে হাঁটো।',
    'Walk with the Bisarjan procession on Dashami evening.',
  ),
];

export const ACHIEVEMENT_BY_ID: Record<string, AchievementDef> = Object.fromEntries(
  ACHIEVEMENTS.map((a) => [a.id, a]),
);
