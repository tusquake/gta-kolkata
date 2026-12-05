import type { MissionDef } from '../missions/runner';
import {
  KEY_PREFIX,
  defaultKV,
  isRec,
  loadJson,
  saveJson,
  type Bi,
  type KV,
} from '../progress/store';

/**
 * Relationship meters (pure store). Every story character has a 0-100 bond with the player. It
 * grows by talking (a daily cap), by gifts (one street-food treat per character per day) and by
 * finishing missions that involve them. Milestones unlock a bonus: a new line set (dialogue
 * context `bond-<speaker>`), cheaper prices, and small gifts of money.
 */
export const BOND_KEY = `${KEY_PREFIX}bonds`;
export const BOND_MAX = 100;
export const TALK_GAIN = 3;
export const TALK_DAILY_CAP = 6;
export const GIFT_GAIN = 10;
export const MISSION_GAIN = 8;
/** Hearts shown in the UI (value / 20). */
export const HEARTS = 5;

export type MilestoneKind = 'lines' | 'discount' | 'gift' | 'gift-big';
export interface Milestone {
  at: number;
  kind: MilestoneKind;
  money: number;
  label: Bi;
}

export const MILESTONES: readonly Milestone[] = [
  {
    at: 25,
    kind: 'lines',
    money: 0,
    label: { bn: 'নতুন কথাবার্তা', en: 'Opens up: new things to say' },
  },
  {
    at: 50,
    kind: 'discount',
    money: 0,
    label: { bn: 'দামে ছাড়', en: 'A friend’s price: 2% off at stalls' },
  },
  { at: 75, kind: 'gift', money: 120, label: { bn: 'ছোট্ট উপহার', en: 'A small gift: ₹120' } },
  { at: 100, kind: 'gift-big', money: 250, label: { bn: 'আপনজন', en: 'Family now: gift of ₹250' } },
];

/** Stall prices drop 2% for every character whose bond reached the discount milestone (max 10%). */
export const DISCOUNT_PER_FRIEND = 0.02;
export const MAX_DISCOUNT = 0.1;

export interface GiftSpec {
  food: string;
  price: number;
  bn: string;
  en: string;
}

const DEFAULT_GIFT: GiftSpec = { food: 'jhalmuri', price: 30, bn: 'ঝালমুড়ি', en: 'jhalmuri' };
const GIFTS: Record<string, GiftSpec> = {
  thakuma: { food: 'sandesh', price: 40, bn: 'সন্দেশ', en: 'sandesh' },
  pishi: { food: 'jilipi', price: 30, bn: 'জিলিপি', en: 'jilipi' },
  'taxi-dada': { food: 'cha-bhar', price: 15, bn: 'ভাঁড়ের চা', en: 'a bhaar of chai' },
  'chawala-kaku': { food: 'singara', price: 20, bn: 'সিঙাড়া', en: 'a singara' },
  'college-friend': { food: 'kathi-roll', price: 60, bn: 'কাঠি রোল', en: 'a kathi roll' },
  'idol-maker': { food: 'rosogolla', price: 40, bn: 'রসগোল্লা', en: 'a rosogolla' },
  bookseller: { food: 'ghugni', price: 25, bn: 'ঘুগনি', en: 'ghugni' },
  bhola: { food: 'cha-bhar', price: 15, bn: 'ভাঁড়ের চা', en: 'a bhaar of chai' },
  'munni-didi': { food: 'fuchka', price: 25, bn: 'ফুচকা', en: 'fuchka' },
  'lahiri-babu': { food: 'mishti-doi', price: 45, bn: 'মিষ্টি দই', en: 'mishti doi' },
  montu: { food: 'jhalmuri', price: 30, bn: 'ঝালমুড়ি', en: 'jhalmuri' },
  'depot-babu': { food: 'singara', price: 20, bn: 'সিঙাড়া', en: 'a singara' },
  'daroga-haldar': { food: 'cha-bhar', price: 15, bn: 'ভাঁড়ের চা', en: 'a bhaar of chai' },
  'shyamal-babu': { food: 'sandesh', price: 40, bn: 'সন্দেশ', en: 'sandesh' },
};

export const giftFor = (npcId: string): GiftSpec => GIFTS[npcId] ?? DEFAULT_GIFT;

export const bondContext = (speaker: string): string => `bond-${speaker}`;

/** Story characters a mission involves: those it asks you to talk to. */
export function missionNpcs(def: MissionDef): string[] {
  const out = new Set<string>();
  for (const s of def.steps) if (s.event?.startsWith('talk:')) out.add(s.event.slice(5));
  return [...out];
}

const clamp = (v: number): number => Math.max(0, Math.min(BOND_MAX, v));

export interface BondRow {
  id: string;
  bn: string;
  en: string;
  value: number;
  hearts: number;
  /** The next milestone not yet reached, or null. */
  next: Milestone | null;
}

export class Bonds {
  private readonly v = new Map<string, number>();
  private readonly claimed = new Set<string>();
  private readonly talkDay = new Map<string, { day: number; gained: number }>();
  private readonly giftDay = new Map<string, number>();
  private dirty = false;

  constructor(private readonly kv: KV | null = defaultKV()) {
    const raw = loadJson(kv, BOND_KEY);
    if (!isRec(raw)) return;
    if (isRec(raw.v))
      for (const [k, x] of Object.entries(raw.v))
        if (typeof x === 'number' && Number.isFinite(x)) this.v.set(k, clamp(x));
    if (Array.isArray(raw.claimed))
      for (const c of raw.claimed) if (typeof c === 'string') this.claimed.add(c);
    if (isRec(raw.gifts))
      for (const [k, x] of Object.entries(raw.gifts))
        if (typeof x === 'number') this.giftDay.set(k, x);
  }

  value(id: string): number {
    return this.v.get(id) ?? 0;
  }

  hearts(id: string): number {
    return Math.min(HEARTS, Math.floor(this.value(id) / (BOND_MAX / HEARTS)));
  }

  /** True once the new line set (`bond-<speaker>` dialogue) is open for this character. */
  linesUnlocked(id: string): boolean {
    return this.value(id) >= MILESTONES[0]!.at;
  }

  /** Multiplier for stall prices from friendships (1 when you have none). */
  priceFactor(): number {
    let friends = 0;
    for (const x of this.v.values()) if (x >= 50) friends++;
    return 1 - Math.min(MAX_DISCOUNT, friends * DISCOUNT_PER_FRIEND);
  }

  /** Adds to a bond; returns the milestones crossed by this change (each pays out once). */
  private add(id: string, amount: number): Milestone[] {
    if (!(amount > 0)) return [];
    const before = this.value(id);
    const after = clamp(before + amount);
    if (after === before) return [];
    this.v.set(id, after);
    this.dirty = true;
    const hit: Milestone[] = [];
    for (const m of MILESTONES) {
      const key = `${id}:${m.at}`;
      if (after >= m.at && !this.claimed.has(key)) {
        this.claimed.add(key);
        hit.push(m);
      }
    }
    return hit;
  }

  /** A conversation. Rises by TALK_GAIN until the day's cap. `day` is any integer per game day. */
  talk(id: string, day: number): { gained: number; milestones: Milestone[] } {
    let t = this.talkDay.get(id);
    if (!t || t.day !== day) {
      t = { day, gained: 0 };
      this.talkDay.set(id, t);
    }
    const gain = Math.min(TALK_GAIN, TALK_DAILY_CAP - t.gained);
    if (gain <= 0) return { gained: 0, milestones: [] };
    t.gained += gain;
    return { gained: gain, milestones: this.add(id, gain) };
  }

  /** True when this character can still take a gift today. */
  canGift(id: string, day: number): boolean {
    return this.giftDay.get(id) !== day;
  }

  /** A food gift (the caller deducts the price). One per character per day. */
  gift(id: string, day: number): { ok: boolean; milestones: Milestone[] } {
    if (!this.canGift(id, day)) return { ok: false, milestones: [] };
    this.giftDay.set(id, day);
    this.dirty = true;
    return { ok: true, milestones: this.add(id, GIFT_GAIN) };
  }

  /** A mission that involves this character was completed. */
  missionDone(id: string): Milestone[] {
    return this.add(id, MISSION_GAIN);
  }

  rows(npcs: readonly { id: string; bengali: string; english: string }[]): BondRow[] {
    return npcs.map((n) => {
      const value = this.value(n.id);
      return {
        id: n.id,
        bn: n.bengali,
        en: n.english,
        value,
        hearts: this.hearts(n.id),
        next: MILESTONES.find((m) => value < m.at) ?? null,
      };
    });
  }

  reset(): void {
    this.v.clear();
    this.claimed.clear();
    this.talkDay.clear();
    this.giftDay.clear();
    this.dirty = true;
    this.flush();
  }

  flush(): void {
    if (!this.dirty) return;
    this.dirty = false;
    saveJson(this.kv, BOND_KEY, {
      v: Object.fromEntries(this.v),
      claimed: [...this.claimed],
      gifts: Object.fromEntries(this.giftDay),
    });
  }
}

/** Hearts as text: filled and empty. */
export const heartsText = (n: number): string =>
  '♥'.repeat(Math.max(0, Math.min(HEARTS, n))) +
  '♡'.repeat(HEARTS - Math.max(0, Math.min(HEARTS, n)));
