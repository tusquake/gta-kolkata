import type { Bilingual } from '../types';
import type { SeasonId } from '../calendar/seasons';

export type FoodCategory = 'sweet' | 'street' | 'meal' | 'drink' | 'snack';

export interface FoodItem {
  id: string;
  bengali: string;
  english: string;
  category: FoodCategory;
  description: Bilingual;
  /** Price in rupees. */
  price: number;
  /** Stamina restored, 0..100 scale. */
  stamina: number;
  /** Seasons in which it is sold, or 'all'. */
  seasons: SeasonId[] | 'all';
}

const ALL = 'all' as const;

export const FOODS: FoodItem[] = [
  {
    id: 'rosogolla',
    bengali: 'রসগোল্লা',
    english: 'Rosogolla',
    category: 'sweet',
    price: 15,
    stamina: 12,
    seasons: ALL,
    description: {
      en: 'Soft, spongy balls of fresh chhena (cottage cheese) cooked in light sugar syrup. One of the best-loved Bengali sweets.',
      bn: 'ছানা দিয়ে তৈরি নরম, স্পঞ্জের মতো গোলা, হালকা চিনির রসে ডোবানো। বাঙালির অন্যতম প্রিয় মিষ্টি।',
    },
  },
  {
    id: 'sandesh',
    bengali: 'সন্দেশ',
    english: 'Sandesh',
    category: 'sweet',
    price: 20,
    stamina: 10,
    seasons: ALL,
    description: {
      en: 'A delicate sweet made from fresh chhena and sugar or jaggery, often pressed into pretty moulds. Offered at celebrations and at home.',
      bn: 'ছানা আর চিনি বা গুড় দিয়ে তৈরি নরম মিষ্টি, প্রায়ই সুন্দর ছাঁচে গড়া হয়। উৎসবে ও ঘরোয়া আপ্যায়নে পরিবেশন করা হয়।',
    },
  },
  {
    id: 'mishti-doi',
    bengali: 'মিষ্টি দই',
    english: 'Mishti Doi',
    category: 'sweet',
    price: 30,
    stamina: 14,
    seasons: ALL,
    description: {
      en: 'Sweet yogurt set in a clay pot, with a light caramel colour and a creamy taste. The earthen pot keeps it cool.',
      bn: 'মাটির ভাঁড়ে জমানো মিষ্টি দই, হালকা ক্যারামেল রঙ আর ক্রিমি স্বাদ। মাটির পাত্রে দই ঠান্ডা থাকে।',
    },
  },
  {
    id: 'kathi-roll',
    bengali: 'কাঠি রোল',
    english: 'Kathi Roll',
    category: 'street',
    price: 60,
    stamina: 22,
    seasons: ALL,
    description: {
      en: 'Spiced egg, kebab or paneer wrapped in a flaky paratha with onions and sauce. Widely said to have started in Kolkata.',
      bn: 'ডিম, কাবাব বা পনির, পেঁয়াজ ও সসসহ পরোটায় মোড়ানো। অনেকের মতে এর জন্ম কলকাতায়।',
    },
  },
  {
    id: 'fuchka',
    bengali: 'ফুচকা',
    english: 'Fuchka',
    category: 'street',
    price: 30,
    stamina: 10,
    seasons: ALL,
    description: {
      en: 'Crisp hollow shells filled with spiced potato and chickpeas, dipped in tangy tamarind water. You eat them in one bite.',
      bn: 'মচমচে ফাঁপা খোলে মশলাদার আলু আর ছোলা ভরে তেঁতুলের টক জলে ডুবিয়ে এক কামড়ে খেতে হয়।',
    },
  },
  {
    id: 'jhalmuri',
    bengali: 'ঝালমুড়ি',
    english: 'Jhalmuri',
    category: 'snack',
    price: 20,
    stamina: 8,
    seasons: ALL,
    description: {
      en: 'Puffed rice tossed with mustard oil, onion, chilli, peanuts and spices, served in a paper cone. A favourite on the Maidan and by the river.',
      bn: 'মুড়ির সঙ্গে সরষের তেল, পেঁয়াজ, লঙ্কা, বাদাম আর মশলা মাখিয়ে ঠোঙায় দেওয়া হয়। ময়দান ও গঙ্গার ধারে খুব জনপ্রিয়।',
    },
  },
  {
    id: 'ghugni',
    bengali: 'ঘুগনি',
    english: 'Ghugni',
    category: 'street',
    price: 25,
    stamina: 16,
    seasons: ALL,
    description: {
      en: 'A warm, spiced curry of dried yellow peas topped with chopped onion, chilli and coriander. A filling snack at any time of day.',
      bn: 'শুকনো হলুদ মটরের গরম মশলাদার তরকারি, ওপরে কুচানো পেঁয়াজ, লঙ্কা আর ধনেপাতা। দিনের যেকোনো সময়ের পেট-ভরা খাবার।',
    },
  },
  {
    id: 'luchi-alur-dom',
    bengali: 'লুচি-আলুর দম',
    english: 'Luchi with Alur Dom',
    category: 'meal',
    price: 50,
    stamina: 30,
    seasons: ALL,
    description: {
      en: 'Puffed, fried flatbreads made of fine flour, served with a spicy potato curry. A classic Sunday breakfast and festival treat.',
      bn: 'ময়দার ফুলকো লুচি আর ঝালঝাল আলুর দম। রবিবারের সকাল আর উৎসবের চিরকালের খাবার।',
    },
  },
  {
    id: 'ilish-bhapa',
    bengali: 'ইলিশ ভাপা',
    english: 'Ilish Bhapa',
    category: 'meal',
    price: 250,
    stamina: 45,
    seasons: ['borsha', 'shorot'],
    description: {
      en: 'Hilsa fish steamed in a mustard and green chilli paste. Hilsa is loved in the rainy season and is a proud Bengali delicacy.',
      bn: 'সরষে আর কাঁচালঙ্কার বাটায় ভাপে রাঁধা ইলিশ। বর্ষার ইলিশ বাঙালির গর্বের খাবার।',
    },
  },
  {
    id: 'biryani',
    bengali: 'ডিম-আলু বিরিয়ানি',
    english: 'Biryani with Egg and Potato',
    category: 'meal',
    price: 180,
    stamina: 42,
    seasons: ALL,
    description: {
      en: 'Fragrant rice with tender meat, a boiled egg and a soft potato. The potato is the signature of the Kolkata style.',
      bn: 'সুগন্ধি চালের সঙ্গে নরম মাংস, সেদ্ধ ডিম আর আলু। আলু কলকাতার বিরিয়ানির নিজস্ব পরিচয়।',
    },
  },
  {
    id: 'mutton-chop',
    bengali: 'মাটন চপ',
    english: 'Mutton Chop',
    category: 'snack',
    price: 70,
    stamina: 24,
    seasons: ALL,
    description: {
      en: 'A crumb-coated, deep-fried patty of spiced mutton, crisp outside and soft inside. Usually eaten with a salad and kasundi mustard.',
      bn: 'মশলাদার মাংসের পুর ভরে ক্রাম্বে মুড়ে ভাজা চপ, বাইরে মচমচে ভেতরে নরম। কাসুন্দি আর স্যালাডের সঙ্গে খাওয়া হয়।',
    },
  },
  {
    id: 'fish-fry',
    bengali: 'ফিশ ফ্রাই',
    english: 'Fish Fry',
    category: 'snack',
    price: 90,
    stamina: 28,
    seasons: ALL,
    description: {
      en: 'A fillet of fish coated in breadcrumbs and fried until golden, served with kasundi. A favourite at old cabins and restaurants.',
      bn: 'মাছের ফিলে ক্রাম্ব মাখিয়ে সোনালি করে ভাজা, সঙ্গে কাসুন্দি। পুরোনো কেবিন আর রেস্তোরাঁর পছন্দের খাবার।',
    },
  },
  {
    id: 'cha-bhar',
    bengali: 'ভাঁড়ের চা',
    english: 'Cha in a Clay Bhar',
    category: 'drink',
    price: 10,
    stamina: 6,
    seasons: ALL,
    description: {
      en: 'Hot milk tea served in a small unglazed clay cup. The earthen cup adds a lovely smell and is thrown away after use.',
      bn: 'ছোট মাটির ভাঁড়ে গরম দুধ-চা। মাটির গন্ধে চায়ের স্বাদ আরও মিষ্টি হয়, খাওয়ার পর ভাঁড় ফেলে দেওয়া হয়।',
    },
  },
  {
    id: 'daab',
    bengali: 'ডাব',
    english: 'Daab (Tender Coconut)',
    category: 'drink',
    price: 40,
    stamina: 14,
    seasons: ['grishmo', 'borsha', 'shorot'],
    description: {
      en: 'Fresh water from a green tender coconut, cut open in front of you. Cooling and refreshing in the hot, humid months.',
      bn: 'কচি সবুজ ডাবের জল, চোখের সামনে কেটে দেওয়া হয়। গরম আর ভ্যাপসা দিনে ঠান্ডা ও তরতাজা করে।',
    },
  },
  {
    id: 'nolen-gur-ice-cream',
    bengali: 'নলেন গুড়ের আইসক্রিম',
    english: 'Nolen Gur Ice-cream',
    category: 'sweet',
    price: 50,
    stamina: 15,
    seasons: ['sheet'],
    description: {
      en: 'Ice-cream flavoured with nolen gur, the date-palm jaggery harvested in winter. It tastes of caramel and smoke and is only found in the cold months.',
      bn: 'শীতকালের খেজুর রসের নলেন গুড়ে তৈরি আইসক্রিম। স্বাদে ক্যারামেলের মতো মিষ্টি, শুধু শীতেই পাওয়া যায়।',
    },
  },
  {
    id: 'jilipi',
    bengali: 'জিলিপি',
    english: 'Jilipi',
    category: 'sweet',
    price: 15,
    stamina: 9,
    seasons: ALL,
    description: {
      en: 'Golden spirals of fried batter soaked in sugar syrup, crisp and juicy together. Often bought hot from a sweet shop.',
      bn: 'ময়দার গোলা পাক দিয়ে ভেজে চিনির রসে ডোবানো, একসঙ্গে মচমচে আর রসালো। মিষ্টির দোকান থেকে গরম গরম কেনা হয়।',
    },
  },
  {
    id: 'singara',
    bengali: 'সিঙাড়া',
    english: 'Singara',
    category: 'snack',
    price: 10,
    stamina: 12,
    seasons: ALL,
    description: {
      en: 'A crisp triangular pastry stuffed with spiced potato, peas and sometimes cauliflower. Best eaten hot with tea.',
      bn: 'মশলাদার আলু, মটরশুঁটি আর কখনও ফুলকপির পুর দেওয়া মচমচে তেকোনা ভাজা। চায়ের সঙ্গে গরম গরম সেরা।',
    },
  },
  {
    id: 'moghlai-paratha',
    bengali: 'মোগলাই পরোটা',
    english: 'Moghlai Paratha',
    category: 'meal',
    price: 80,
    stamina: 32,
    seasons: ALL,
    description: {
      en: 'A fried paratha stuffed with egg and spiced minced meat, folded into a square packet. Served with potato curry and onion.',
      bn: 'ডিম আর মশলাদার কিমার পুর ভরে চৌকো করে ভাঁজ করা ভাজা পরোটা। সঙ্গে আলুর তরকারি আর পেঁয়াজ।',
    },
  },
  {
    id: 'telebhaja',
    bengali: 'তেলেভাজা',
    english: 'Telebhaja',
    category: 'snack',
    price: 20,
    stamina: 12,
    seasons: ALL,
    description: {
      en: 'Fritters such as beguni (aubergine) and piyaji (onion) fried in a gram-flour batter. Perfect with puffed rice on a rainy evening.',
      bn: 'বেসনে ডোবানো বেগুনি, পেঁয়াজির মতো ভাজা। বৃষ্টির বিকেলে মুড়ির সঙ্গে দারুণ লাগে।',
    },
  },
  {
    id: 'payesh',
    bengali: 'পায়েস',
    english: 'Payesh',
    category: 'sweet',
    price: 40,
    stamina: 20,
    seasons: ALL,
    description: {
      en: 'A creamy rice pudding cooked in milk with sugar or jaggery and fragrant rice. It is made for birthdays and many family occasions.',
      bn: 'দুধ, চিনি বা গুড় আর সুগন্ধি চালে রাঁধা ঘন পায়েস। জন্মদিন ও নানা পারিবারিক অনুষ্ঠানে রান্না হয়।',
    },
  },
  {
    id: 'pantua',
    bengali: 'পান্তুয়া',
    english: 'Pantua',
    category: 'sweet',
    price: 15,
    stamina: 12,
    seasons: ALL,
    description: {
      en: 'A deep-fried ball of milk solids soaked in syrup, dark brown outside and soft inside. A cousin of the gulab jamun.',
      bn: 'ছানা-খোয়ার গোলা ভেজে রসে ডোবানো, বাইরে গাঢ় বাদামি আর ভেতরে নরম। গুলাব জামুনের আত্মীয়।',
    },
  },
];

export const FOOD_BY_ID: Record<string, FoodItem> = Object.fromEntries(FOODS.map((f) => [f.id, f]));

/** Number of distinct foods that completes the food trail. */
export const FOOD_TRAIL_TARGET = 15;

export function isAvailable(food: FoodItem, season: SeasonId): boolean {
  return food.seasons === 'all' || food.seasons.includes(season);
}
