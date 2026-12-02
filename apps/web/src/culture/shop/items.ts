import type { Bilingual } from '../types';

export type ShopSlot = 'outfit' | 'accessory' | 'npc-accessory';
export type ShopTarget = 'player' | 'npc';

export interface ShopItem {
  id: string;
  bengali: string;
  english: string;
  slot: ShopSlot;
  target: ShopTarget;
  /** Price in rupees; 0 means free (owned from the start). */
  price: number;
  description: Bilingual;
  /** Optional colour hints (CSS hex) for the character model. */
  colors?: { primary: string; secondary?: string };
}

/** Vehicle paint is not sold here (it belongs to the vehicles module). */
export const SHOP_ITEMS: ShopItem[] = [
  {
    id: 'casual',
    bengali: 'রোজকার পোশাক',
    english: 'Everyday Casual',
    slot: 'outfit',
    target: 'player',
    price: 0,
    description: {
      en: 'A comfortable shirt and trousers for walking around the city.',
      bn: 'শহরে ঘোরার জন্য আরামদায়ক শার্ট আর প্যান্ট।',
    },
    colors: { primary: '#4f7cac', secondary: '#2f3e55' },
  },
  {
    id: 'school-jacket',
    bengali: 'স্কুলের জ্যাকেট',
    english: 'School Jacket',
    slot: 'outfit',
    target: 'player',
    price: 0,
    description: {
      en: 'A plain navy school jacket, free for everyone.',
      bn: 'সাদামাটা নেভি রঙের স্কুল জ্যাকেট, সবার জন্য বিনামূল্যে।',
    },
    colors: { primary: '#1f3a68' },
  },
  {
    id: 'college-jacket',
    bengali: 'কলেজের জ্যাকেট',
    english: 'College Jacket',
    slot: 'outfit',
    target: 'player',
    price: 0,
    description: {
      en: 'A plain maroon college jacket, free for everyone.',
      bn: 'সাদামাটা মেরুন রঙের কলেজ জ্যাকেট, সবার জন্য বিনামূল্যে।',
    },
    colors: { primary: '#7a1f2b' },
  },
  {
    id: 'dhuti-panjabi',
    bengali: 'ধুতি-পাঞ্জাবি',
    english: 'Dhuti-Panjabi',
    slot: 'outfit',
    target: 'player',
    price: 600,
    description: {
      en: 'A white dhuti with a panjabi, worn for festivals and special days.',
      bn: 'সাদা ধুতির সঙ্গে পাঞ্জাবি, উৎসব আর বিশেষ দিনে পরার পোশাক।',
    },
    colors: { primary: '#f4efe0', secondary: '#e0b84a' },
  },
  {
    id: 'lal-paar-saree',
    bengali: 'লালপাড় শাড়ি',
    english: 'White Saree with Red Border',
    slot: 'outfit',
    target: 'player',
    price: 900,
    description: {
      en: 'A white saree with a red border, a classic Bengali festival look.',
      bn: 'সাদা জমিতে লাল পাড়ের শাড়ি, বাঙালি উৎসবের চিরায়ত সাজ।',
    },
    colors: { primary: '#f7f3ea', secondary: '#c62828' },
  },
  {
    id: 'kurta-pyjama',
    bengali: 'কুর্তা-পাজামা',
    english: 'Kurta-Pyjama',
    slot: 'outfit',
    target: 'player',
    price: 500,
    description: {
      en: 'A soft cotton kurta with pyjama, easy to wear on warm days.',
      bn: 'নরম সুতির কুর্তা আর পাজামা, গরমের দিনে পরতে আরামদায়ক।',
    },
    colors: { primary: '#2e7d6b', secondary: '#f4efe0' },
  },
  {
    id: 'tant-saree',
    bengali: 'তাঁতের শাড়ি',
    english: 'Tant Cotton Saree',
    slot: 'outfit',
    target: 'player',
    price: 800,
    description: {
      en: 'A light handloom cotton saree, comfortable in humid weather.',
      bn: 'হালকা তাঁতের সুতির শাড়ি, ভ্যাপসা আবহাওয়ায় আরামদায়ক।',
    },
    colors: { primary: '#e8a33d', secondary: '#2f4b7c' },
  },
  {
    id: 'winter-shawl',
    bengali: 'শীতের চাদর',
    english: 'Winter Shawl',
    slot: 'accessory',
    target: 'player',
    price: 300,
    description: {
      en: 'A warm woollen shawl for the cool winter evenings.',
      bn: 'শীতের ঠান্ডা সন্ধ্যার জন্য গরম উলের চাদর।',
    },
    colors: { primary: '#8a5a44' },
  },
  {
    id: 'gamchha',
    bengali: 'গামছা',
    english: 'Gamchha',
    slot: 'accessory',
    target: 'player',
    price: 80,
    description: {
      en: 'A light checked cotton towel scarf, handy in the heat.',
      bn: 'হালকা চেক সুতির গামছা, গরমে কাজে লাগে।',
    },
    colors: { primary: '#d32f2f', secondary: '#ffffff' },
  },
  {
    id: 'black-umbrella',
    bengali: 'কালো ছাতা',
    english: 'Black Umbrella',
    slot: 'accessory',
    target: 'player',
    price: 150,
    description: {
      en: 'A sturdy black umbrella for the monsoon.',
      bn: 'বর্ষার জন্য মজবুত কালো ছাতা।',
    },
    colors: { primary: '#222222' },
  },
  {
    id: 'sunglasses',
    bengali: 'রোদচশমা',
    english: 'Sunglasses',
    slot: 'accessory',
    target: 'player',
    price: 200,
    description: {
      en: 'Plain sunglasses for bright summer days.',
      bn: 'কড়া রোদের দিনের জন্য সাদামাটা রোদচশমা।',
    },
    colors: { primary: '#111111' },
  },
  {
    id: 'shankha-pola',
    bengali: 'শাঁখা-পলা',
    english: 'Shankha-Pola Bangles',
    slot: 'npc-accessory',
    target: 'npc',
    price: 120,
    description: {
      en: 'Traditional white conch-shell and red coral bangles worn by many Bengali women. Adds this accessory to passers-by in the city.',
      bn: 'অনেক বাঙালি মহিলার পরা ঐতিহ্যবাহী সাদা শাঁখা আর লাল পলার চুড়ি। শহরের পথচারীদের মধ্যে এই সাজ যোগ করে।',
    },
    colors: { primary: '#f7f3ea', secondary: '#c62828' },
  },
];

export const SHOP_ITEM_BY_ID: Record<string, ShopItem> = Object.fromEntries(
  SHOP_ITEMS.map((i) => [i.id, i]),
);

/** Items every player owns from the start. */
export const DEFAULT_OWNED: string[] = SHOP_ITEMS.filter((i) => i.price === 0).map((i) => i.id);
export const DEFAULT_OUTFIT = 'casual';
