import { calcReward, clamp, pick } from './common';
import type { Bilingual, Rng } from './types';

export interface Personality {
  id: 'mishti' | 'gombhir' | 'raja';
  name: Bilingual;
  /** Share of the gap to the offer the seller gives up each round. */
  concession: number;
  startPatience: number;
  /** Lowest price (fraction of the item's fair value) the seller will accept. */
  reserve: number;
  /** How far under the reserve an offer can be before it counts as an insult. */
  tolerance: number;
}

export const PERSONALITIES: readonly Personality[] = [
  {
    id: 'mishti',
    name: { bn: 'মিষ্টি মাসিমা', en: 'Mishti Mashima' },
    concession: 0.45,
    startPatience: 100,
    reserve: 0.8,
    tolerance: 0.3,
  },
  {
    id: 'raja',
    name: { bn: 'রাজা দা', en: 'Raja Da' },
    concession: 0.35,
    startPatience: 90,
    reserve: 0.85,
    tolerance: 0.22,
  },
  {
    id: 'gombhir',
    name: { bn: 'গম্ভীর কাকু', en: 'Gombhir Kaku' },
    concession: 0.25,
    startPatience: 80,
    reserve: 0.92,
    tolerance: 0.15,
  },
];

export interface Item {
  name: Bilingual;
  value: number;
}
export const ITEMS: readonly Item[] = [
  { name: { bn: 'তাঁতের গামছা', en: 'Tant gamchha' }, value: 120 },
  { name: { bn: 'মাটির হাঁড়ি', en: 'Clay handi' }, value: 90 },
  { name: { bn: 'কাঁথা স্টিচের ব্যাগ', en: 'Kantha tote bag' }, value: 250 },
  { name: { bn: 'শান্তিপুরী ধুতি', en: 'Shantipuri dhoti' }, value: 400 },
  { name: { bn: 'শোলার মুকুট', en: 'Shola crown' }, value: 180 },
];

type Mood =
  | 'greet'
  | 'counter'
  | 'lowball'
  | 'close'
  | 'deal'
  | 'angry'
  | 'walk'
  | 'repeat'
  | 'late';

const LINES: Record<Mood, Bilingual[]> = {
  greet: [
    {
      bn: 'আসুন আসুন দাদা! খাঁটি জিনিস, দাম ₹{ask}।',
      en: 'Come, come! Genuine stuff, only ₹{ask}.',
    },
    {
      bn: 'এমন জিনিস কলকাতায় পাবেন না, ₹{ask} মাত্র!',
      en: 'You will not find this in all Kolkata, just ₹{ask}!',
    },
  ],
  counter: [
    { bn: 'আচ্ছা আচ্ছা, আপনার জন্য ₹{ask}।', en: 'Alright, alright, for you ₹{ask}.' },
    { bn: 'বউনির সময়, ₹{ask} দিন, ব্যস!', en: 'First sale of the day: ₹{ask}, that is it!' },
    { bn: 'ভাই, লোকসান করে দিচ্ছি, ₹{ask}।', en: 'Brother, I am making a loss, ₹{ask}.' },
  ],
  lowball: [
    {
      bn: 'আরে বাবা, এত কম! বাজার চেনেন না?',
      en: 'Arre baba, so little! Do you not know the market?',
    },
    {
      bn: 'ওই দামে তো দোকানের ধুলোও মেলে না!',
      en: 'For that price you cannot even buy the shop dust!',
    },
  ],
  close: [
    { bn: 'প্রায় এসে গেছেন, আর একটু বাড়ান।', en: 'You are almost there, raise it a little.' },
    {
      bn: 'হুম, দর ভালোই করছেন, শেষ কথা ₹{ask}।',
      en: 'Hmm, good bargaining. My last word: ₹{ask}.',
    },
  ],
  deal: [
    {
      bn: 'ঠিক আছে, আপনার সঙ্গে ব্যবসা করে আনন্দ! নিয়ে যান।',
      en: 'Fine, a pleasure to deal with you! Take it.',
    },
    { bn: 'হয়ে গেল! আবার আসবেন দাদা।', en: 'Done! Come again, dada.' },
  ],
  angry: [
    { bn: 'আর কত ঘ্যান ঘ্যান করবেন?', en: 'How long will you keep nagging?' },
    { bn: 'আমার ধৈর্য কিন্তু ফুরিয়ে আসছে!', en: 'My patience is running out!' },
  ],
  walk: [
    { bn: 'যান যান, অন্য দোকান দেখুন!', en: 'Go, go, try another shop!' },
    { bn: 'আজ আর বেচব না, দোকান বন্ধ!', en: 'I am not selling today, shop closed!' },
  ],
  repeat: [
    { bn: 'আবার সেই একই দাম? একটু তো বাড়ান!', en: 'The same price again? Raise it a bit!' },
  ],
  late: [{ bn: 'বেলা গড়িয়ে গেল, এবার শেষ করুন।', en: 'The day is passing, wrap it up now.' }],
};

export const MAX_ROUNDS = 8;
const round5 = (n: number): number => Math.max(5, Math.round(n / 5) * 5);

export type HagglePhase = 'bargain' | 'deal' | 'walked';

/** Turn-based haggling: offers, counter-offers and a patience meter. */
export class HaggleLogic {
  readonly personality: Personality;
  readonly item: Item;
  readonly startAsk: number;
  readonly reserve: number;
  readonly budget: number;
  ask: number;
  patience: number;
  round = 0;
  phase: HagglePhase = 'bargain';
  price = 0;
  offerAmount: number;
  lastOffer = 0;
  line: Bilingual;
  /** Who ended the talks when `phase === 'walked'`. */
  walker: 'player' | 'seller' | null = null;

  constructor(
    private readonly rng: Rng,
    personality?: Personality,
    item?: Item,
  ) {
    this.personality = personality ?? pick(rng, PERSONALITIES);
    this.item = item ?? pick(rng, ITEMS);
    this.startAsk = round5(this.item.value * 1.8);
    this.reserve = round5(this.item.value * this.personality.reserve);
    this.budget = round5(this.reserve * 1.1);
    this.ask = this.startAsk;
    this.patience = this.personality.startPatience;
    this.offerAmount = round5(this.item.value * 0.6);
    this.line = this.say('greet');
  }

  get done(): boolean {
    return this.phase !== 'bargain';
  }
  get won(): boolean {
    return this.phase === 'deal';
  }

  private say(m: Mood): Bilingual {
    const l = pick(this.rng, LINES[m]);
    const f = (s: string): string => s.replace('{ask}', String(this.ask));
    return { bn: f(l.bn), en: f(l.en) };
  }

  adjust(delta: number): void {
    this.offerAmount = clamp(this.offerAmount + delta, 5, this.budget);
  }

  /** Accept the seller's current ask (only within budget). */
  acceptAsk(): boolean {
    if (this.done || this.ask > this.budget) return false;
    this.close(this.ask);
    return true;
  }

  walkAway(): void {
    if (this.done) return;
    this.phase = 'walked';
    this.walker = 'player';
    this.line = { bn: 'ঠিক আছে, আসি তাহলে!', en: 'All right, I will be going then!' };
  }

  private close(price: number): void {
    this.price = price;
    this.phase = 'deal';
    this.line = this.say('deal');
  }

  /** Make an offer (clamped to the budget); the seller reacts. */
  offer(amount: number): void {
    if (this.done) return;
    const p = clamp(round5(amount), 5, this.budget);
    this.round++;
    if (p >= this.ask) return this.close(this.ask);
    if (p >= this.reserve) return this.close(p);

    const gap = (this.reserve - p) / this.reserve;
    let mood: Mood;
    if (gap > this.personality.tolerance) {
      this.patience -= 22 + gap * 50;
      mood = 'lowball';
    } else {
      this.patience -= 8;
      mood = gap < 0.08 ? 'close' : 'counter';
    }
    if (p <= this.lastOffer) {
      this.patience -= 15;
      mood = 'repeat';
    }
    this.lastOffer = Math.max(this.lastOffer, p);
    const next = round5(this.ask - this.personality.concession * (this.ask - p));
    this.ask = Math.max(this.reserve + 5, Math.min(this.ask - 5, next));
    if (this.patience <= 0) {
      this.phase = 'walked';
      this.walker = 'seller';
      this.line = this.say('walk');
      return;
    }
    if (this.round >= MAX_ROUNDS) {
      this.phase = 'walked';
      this.walker = 'seller';
      this.line = this.say('late');
      return;
    }
    if (this.patience < 35 && mood !== 'lowball') mood = 'angry';
    this.line = this.say(mood);
    this.offerAmount = clamp(Math.max(this.offerAmount, p), 5, this.budget);
  }

  get savings(): number {
    return this.won ? this.startAsk - this.price : 0;
  }
  /** Bonus rupees for staying clearly under budget. */
  get budgetBonus(): number {
    return this.won && this.price <= this.budget * 0.9 ? 15 : 0;
  }
  get score(): number {
    return this.savings + this.budgetBonus;
  }

  summary(): { won: boolean; score: number; reward: number; message: Bilingual } {
    const frac = this.won ? this.savings / Math.max(1, this.startAsk - this.reserve) : 0;
    const reward = this.won ? calcReward([25, 100], frac, true) + this.budgetBonus : 0;
    return {
      won: this.won,
      score: this.score,
      reward,
      message: this.won
        ? {
            bn: `₹${this.price}-এ কিনলেন, ₹${this.savings} বাঁচালেন!${this.budgetBonus ? ' বাজেটে বোনাস!' : ''}`,
            en: `Bought for ₹${this.price}, saved ₹${this.savings}!${this.budgetBonus ? ' Budget bonus!' : ''}`,
          }
        : this.walker === 'player'
          ? { bn: 'দর মেটেনি, খালি হাতে ফিরলেন।', en: 'No deal, you walked away empty-handed.' }
          : { bn: 'দোকানদার বিরক্ত হয়ে গেলেন।', en: 'The shopkeeper lost patience.' },
    };
  }
}
