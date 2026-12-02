/** Registry of every landmark: ids are shared by builders, the codex, missions and achievements. */
export interface LandmarkInfo {
  id: string;
  bengali: string;
  english: string;
  /** Which workstream builds it: existing, A (religious/heritage), B (civic/culture/nature), metro. */
  group: 'existing' | 'A' | 'B' | 'metro';
}

export const LANDMARKS: LandmarkInfo[] = [
  {
    id: 'victoria-memorial',
    bengali: 'ভিক্টোরিয়া মেমোরিয়াল',
    english: 'Victoria Memorial',
    group: 'existing',
  },
  { id: 'howrah-bridge', bengali: 'হাওড়া ব্রিজ', english: 'Howrah Bridge', group: 'existing' },
  { id: 'eden-gardens', bengali: 'ইডেন গার্ডেন্স', english: 'Eden Gardens', group: 'existing' },
  { id: 'science-city', bengali: 'সায়েন্স সিটি', english: 'Science City', group: 'existing' },
  { id: 'princep-ghat', bengali: 'প্রিন্সেপ ঘাট', english: 'Princep Ghat', group: 'existing' },
  {
    id: 'puja-pandals',
    bengali: 'পুজো প্যান্ডেল',
    english: 'Durga Puja Pandals',
    group: 'existing',
  },

  {
    id: 'birla-planetarium',
    bengali: 'বিড়লা প্ল্যানেটোরিয়াম',
    english: 'Birla Planetarium',
    group: 'A',
  },
  {
    id: 'st-pauls-cathedral',
    bengali: 'সেন্ট পলস ক্যাথিড্রাল',
    english: "St. Paul's Cathedral",
    group: 'A',
  },
  { id: 'marble-palace', bengali: 'মার্বেল প্যালেস', english: 'Marble Palace', group: 'A' },
  {
    id: 'jorasanko-thakurbari',
    bengali: 'জোড়াসাঁকো ঠাকুরবাড়ি',
    english: 'Jorasanko Thakurbari',
    group: 'A',
  },
  {
    id: 'dakshineswar-kali-temple',
    bengali: 'দক্ষিণেশ্বর কালী মন্দির',
    english: 'Dakshineswar Kali Temple',
    group: 'A',
  },
  { id: 'belur-math', bengali: 'বেলুড় মঠ', english: 'Belur Math', group: 'A' },
  { id: 'kalighat-temple', bengali: 'কালীঘাট মন্দির', english: 'Kalighat Temple', group: 'A' },
  { id: 'nakhoda-mosque', bengali: 'নাখোদা মসজিদ', english: 'Nakhoda Mosque', group: 'A' },
  {
    id: 'pareshnath-jain-temple',
    bengali: 'পরেশনাথ জৈন মন্দির',
    english: 'Pareshnath Jain Temple',
    group: 'A',
  },
  { id: 'armenian-church', bengali: 'আর্মেনিয়ান চার্চ', english: 'Armenian Church', group: 'A' },
  { id: 'mother-house', bengali: 'মাদার হাউস', english: 'Mother House', group: 'A' },
  { id: 'shahid-minar', bengali: 'শহিদ মিনার', english: 'Shahid Minar', group: 'A' },
  { id: 'fort-william', bengali: 'ফোর্ট উইলিয়াম', english: 'Fort William', group: 'A' },
  { id: 'raj-bhavan', bengali: 'রাজভবন', english: 'Raj Bhavan', group: 'A' },

  { id: 'writers-building', bengali: 'রাইটার্স বিল্ডিং', english: "Writers' Building", group: 'B' },
  {
    id: 'general-post-office',
    bengali: 'জেনারেল পোস্ট অফিস',
    english: 'General Post Office',
    group: 'B',
  },
  {
    id: 'calcutta-high-court',
    bengali: 'কলকাতা হাইকোর্ট',
    english: 'Calcutta High Court',
    group: 'B',
  },
  { id: 'town-hall', bengali: 'কলকাতা টাউন হল', english: 'Town Hall', group: 'B' },
  { id: 'rabindra-sadan', bengali: 'রবীন্দ্র সদন', english: 'Rabindra Sadan', group: 'B' },
  { id: 'nandan', bengali: 'নন্দন', english: 'Nandan', group: 'B' },
  {
    id: 'academy-of-fine-arts',
    bengali: 'অ্যাকাডেমি অফ ফাইন আর্টস',
    english: 'Academy of Fine Arts',
    group: 'B',
  },
  { id: 'indian-museum', bengali: 'ভারতীয় জাদুঘর', english: 'Indian Museum', group: 'B' },
  { id: 'sealdah-station', bengali: 'শিয়ালদহ স্টেশন', english: 'Sealdah Station', group: 'B' },
  { id: 'howrah-station', bengali: 'হাওড়া স্টেশন', english: 'Howrah Station', group: 'B' },
  { id: 'vidyasagar-setu', bengali: 'বিদ্যাসাগর সেতু', english: 'Vidyasagar Setu', group: 'B' },
  { id: 'millennium-park', bengali: 'মিলেনিয়াম পার্ক', english: 'Millennium Park', group: 'B' },
  {
    id: 'mullick-ghat',
    bengali: 'মল্লিক ঘাট ফুলবাজার',
    english: 'Mullick Ghat Flower Market',
    group: 'B',
  },
  { id: 'kumartuli', bengali: 'কুমারটুলি', english: 'Kumartuli', group: 'B' },
  {
    id: 'hogg-market',
    bengali: 'নিউ মার্কেট (হগ মার্কেট)',
    english: 'Hogg Market (New Market)',
    group: 'B',
  },
  { id: 'coffee-house', bengali: 'কফি হাউস', english: 'College Street Coffee House', group: 'B' },
  {
    id: 'presidency-senate-house',
    bengali: 'প্রেসিডেন্সি ও সেনেট হাউস',
    english: 'Presidency University and Senate House',
    group: 'B',
  },
  {
    id: 'alipore-zoo-gate',
    bengali: 'আলিপুর চিড়িয়াখানা',
    english: 'Alipore Zoo Gate',
    group: 'B',
  },
  {
    id: 'great-banyan',
    bengali: 'মহাবটবৃক্ষ',
    english: 'The Great Banyan, Botanical Garden',
    group: 'B',
  },
  { id: 'eco-park', bengali: 'ইকো পার্ক', english: 'Eco Park', group: 'B' },
  { id: 'rabindra-sarobar', bengali: 'রবীন্দ্র সরোবর', english: 'Rabindra Sarobar', group: 'B' },
  { id: 'tangra-chinatown', bengali: 'টেংরা চায়নাটাউন', english: 'Tangra Chinatown', group: 'B' },
  { id: 'gariahat-crossing', bengali: 'গড়িয়াহাট মোড়', english: 'Gariahat Crossing', group: 'B' },
  {
    id: 'shyambazar-crossing',
    bengali: 'শ্যামবাজার পাঁচমাথার মোড়',
    english: 'Shyambazar Five-Point Crossing',
    group: 'B',
  },
  {
    id: 'dhakuria-rowing',
    bengali: 'ঢাকুরিয়া লেক',
    english: 'Dhakuria Lake Rowing Spot',
    group: 'B',
  },

  { id: 'metro-station', bengali: 'কলকাতা মেট্রো', english: 'Kolkata Metro', group: 'metro' },
];

export const LANDMARK_BY_ID: Record<string, LandmarkInfo> = Object.fromEntries(
  LANDMARKS.map((l) => [l.id, l]),
);
