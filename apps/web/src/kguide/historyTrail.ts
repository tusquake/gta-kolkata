/**
 * Local history trail: ten landmarks to visit in order, each with a short bilingual history card.
 * Facts are kept simple, general and non-controversial. Pure progress logic.
 */
import type { Bilingual } from '../culture/types';

export interface TrailStop {
  /** Landmark id (world/landmarkSites). */
  id: string;
  card: Bilingual;
  /** Hindi card, where one exists (English is the fallback). */
  hi?: string;
}

const s = (id: string, en: string, bn: string): TrailStop => ({ id, card: { en, bn } });

export const TRAIL_STOPS: readonly TrailStop[] = [
  s(
    'howrah-bridge',
    'Opened in 1943, this cantilever bridge crosses the Hooghly without a pier in the river. It carries heavy traffic and countless walkers every day.',
    '১৯৪৩ সালে চালু হওয়া এই কান্টিলিভার সেতু হুগলি নদীর ওপর কোনো খুঁটি ছাড়াই দাঁড়িয়ে। রোজ অসংখ্য মানুষ আর গাড়ি এর ওপর দিয়ে যায়।',
  ),
  s(
    'princep-ghat',
    'A riverside ghat on the Hooghly named after James Prinsep, a scholar who lived in Calcutta in the 1800s. Today people come here for the breeze and boat rides.',
    'হুগলির তীরে এই ঘাটের নাম জেমস প্রিন্সেপের নামে, যিনি ঊনবিংশ শতকে কলকাতায় থাকতেন। এখন লোকে আসে নদীর হাওয়া আর নৌকাবিহারে।',
  ),
  s(
    'fort-william',
    'A large star-shaped fort beside the river, built in the 1700s. It is still used by the Indian Army, and the Maidan stretches out beside it.',
    'নদীর ধারে তারার আকারের বিশাল দুর্গ, ১৭০০-র দশকে তৈরি। আজও এটি ভারতীয় সেনার অধীনে, পাশেই ছড়িয়ে আছে ময়দান।',
  ),
  s(
    'eden-gardens',
    'One of the oldest and most famous cricket grounds in India. Cricket has been played here since the 1860s, and the crowd is known for its roar.',
    'ভারতের প্রাচীন ও বিখ্যাত ক্রিকেট মাঠগুলোর একটি। ১৮৬০-এর দশক থেকে এখানে ক্রিকেট খেলা হচ্ছে, আর দর্শকদের গর্জন সবার চেনা।',
  ),
  s(
    'victoria-memorial',
    'A white marble museum set in gardens, opened in 1921 in memory of Queen Victoria. Its galleries tell the story of the city.',
    'বাগানে ঘেরা সাদা মার্বেলের জাদুঘর, ১৯২১ সালে রানি ভিক্টোরিয়ার স্মরণে খোলা হয়। এর গ্যালারিতে শহরের গল্প ধরা আছে।',
  ),
  s(
    'st-pauls-cathedral',
    'An Anglican cathedral consecrated in 1847, built in an Indo-Gothic style with a tall tower and stained glass.',
    '১৮৪৭ সালে উৎসর্গ করা অ্যাংলিকান ক্যাথিড্রাল, ইন্দো-গথিক ধাঁচে গড়া, উঁচু মিনার আর রঙিন কাচে সাজানো।',
  ),
  s(
    'indian-museum',
    'Founded in 1814, it is among the oldest museums in the country, with galleries of art, archaeology and natural history.',
    '১৮১৪ সালে প্রতিষ্ঠিত, দেশের প্রাচীনতম জাদুঘরগুলোর একটি; আছে শিল্প, প্রত্নতত্ত্ব ও প্রকৃতির নানা গ্যালারি।',
  ),
  s(
    'marble-palace',
    'A grand mansion built in the 1830s, famous for its marble floors, statues and a private collection of art.',
    '১৮৩০-এর দশকে তৈরি বিশাল প্রাসাদ, মার্বেলের মেঝে, মূর্তি আর ব্যক্তিগত শিল্পসংগ্রহের জন্য বিখ্যাত।',
  ),
  s(
    'jorasanko-thakurbari',
    'The family home of the Tagores, where Rabindranath Tagore was born in 1861. Part of it is now a museum of his life and work.',
    'ঠাকুর পরিবারের বাড়ি, যেখানে ১৮৬১ সালে রবীন্দ্রনাথের জন্ম। এর একাংশ এখন তাঁর জীবন ও কাজের জাদুঘর।',
  ),
  s(
    'kalighat-temple',
    'A very old temple of the goddess Kali, visited by pilgrims from near and far. Many people say the city is linked to this place.',
    'দেবী কালীর অতি প্রাচীন মন্দির, দূর-দূরান্ত থেকে তীর্থযাত্রীরা আসেন। অনেকে মনে করেন শহরের সঙ্গে এই স্থানের যোগ আছে।',
  ),
];

export const TRAIL_ACHIEVEMENT = 'itihas-pothik';
export const TRAIL_REWARD_RUPEES = 1500;
export const TRAIL_REWARD_XP = 150;

export class HistoryTrail {
  /** Stops visited in order so far. */
  visited = 0;
  rewarded = false;

  get total(): number {
    return TRAIL_STOPS.length;
  }

  get complete(): boolean {
    return this.visited >= TRAIL_STOPS.length;
  }

  /** The stop to go to next, or null when the trail is done. */
  next(): TrailStop | null {
    return TRAIL_STOPS[this.visited] ?? null;
  }

  /** Records a visit; counts only when it is the next stop in order. */
  visit(id: string): boolean {
    if (this.next()?.id !== id) return false;
    this.visited++;
    return true;
  }

  /** The next stop if (x, z) is within its radius. */
  check(
    x: number,
    z: number,
    siteOf: (id: string) => { x: number; z: number; radius: number } | undefined,
  ): TrailStop | null {
    const n = this.next();
    if (!n) return null;
    const site = siteOf(n.id);
    if (!site || Math.hypot(site.x - x, site.z - z) > site.radius) return null;
    return n;
  }

  claim(): boolean {
    if (!this.complete || this.rewarded) return false;
    this.rewarded = true;
    return true;
  }

  toJSON(): { visited: number; rewarded: boolean } {
    return { visited: this.visited, rewarded: this.rewarded };
  }

  restore(raw: unknown): void {
    if (typeof raw !== 'object' || raw === null) return;
    const r = raw as { visited?: unknown; rewarded?: unknown };
    const v = r.visited;
    this.visited =
      typeof v === 'number' && Number.isInteger(v)
        ? Math.min(TRAIL_STOPS.length, Math.max(0, v))
        : 0;
    this.rewarded = r.rewarded === true;
  }
}
