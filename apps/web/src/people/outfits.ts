/**
 * CR03 Outfits (pure): the tailor's catalogue of ten original outfits, what a good name in the
 * neighbourhood saves you, and the book of outfits you own and wear (persisted under
 * `gta-kolkata:outfits`). The hub applies the chosen outfit to the player model; here are only
 * the data and the buying rules. An outfit changes the garment, colours and trim, never the
 * person: skin, hair, build and height stay yours.
 */
import type { Look } from '../characters/characterModel';
import { KEY_PREFIX, defaultKV, isRec, loadJson, saveJson, type KV } from '../progress/store';

export const OUTFITS_KEY = `${KEY_PREFIX}outfits`;
export const EVERYDAY_ID = 'everyday';

/** How people read an outfit (used by NPC reactions, see people/reactions.ts). */
export type OutfitTone = 'plain' | 'traditional' | 'festive' | 'formal' | 'sporty' | 'casual';

export type OutfitLook = Pick<Look, 'style' | 'top' | 'bottom' | 'accent'>;

export interface Outfit {
  id: string;
  bn: string;
  en: string;
  price: number;
  tone: OutfitTone;
  look: OutfitLook;
}

export const OUTFITS: readonly Outfit[] = [
  {
    id: 'panjabi-white',
    bn: 'সাদা পাঞ্জাবি-পাজামা',
    en: 'White panjabi set',
    price: 600,
    tone: 'traditional',
    look: { style: 'kurta', top: 0xf1ecdc, bottom: 0xf0ebdd, accent: 0xc9a64a },
  },
  {
    id: 'panjabi-festive',
    bn: 'পুজোর মেরুন পাঞ্জাবি',
    en: 'Festive maroon panjabi',
    price: 900,
    tone: 'festive',
    look: { style: 'kurta', top: 0x8e1b1b, bottom: 0xf0ebdd, accent: 0xd9a441 },
  },
  {
    id: 'laal-paar',
    bn: 'লালপাড় শাড়ি',
    en: 'Red-bordered saree',
    price: 1400,
    tone: 'festive',
    look: { style: 'saree', top: 0xf4efe0, bottom: 0xf4efe0, accent: 0xc4162a },
  },
  {
    id: 'tant-blue',
    bn: 'নীল তাঁতের শাড়ি',
    en: 'Blue tant saree',
    price: 1100,
    tone: 'traditional',
    look: { style: 'saree', top: 0x1f6f8b, bottom: 0x1f6f8b, accent: 0xe0a31a },
  },
  {
    id: 'checked-lungi',
    bn: 'চেক লুঙ্গি আর ফতুয়া',
    en: 'Checked lungi and fatua',
    price: 300,
    tone: 'plain',
    look: { style: 'lungi', top: 0x3a5f9e, bottom: 0x5a4a3a, accent: 0x2e7d32 },
  },
  {
    id: 'dhuti-panjabi',
    bn: 'ধুতি-পাঞ্জাবি',
    en: 'Dhuti and panjabi',
    price: 750,
    tone: 'traditional',
    look: { style: 'dhuti', top: 0xf1ecdc, bottom: 0xf0ebdd, accent: 0x8e1b1b },
  },
  {
    id: 'nehru-jacket',
    bn: 'জহর কোট',
    en: 'Nehru jacket over kurta',
    price: 1200,
    tone: 'formal',
    look: { style: 'kurta', top: 0x2f5d50, bottom: 0xf0ebdd, accent: 0xe8e2d0 },
  },
  {
    id: 'tracksuit',
    bn: 'মাঠের ট্র্যাকসুট',
    en: 'Maidan tracksuit',
    price: 500,
    tone: 'sporty',
    look: { style: 'tshirt', top: 0x1d2a5a, bottom: 0x15151c, accent: 0x2e7d32 },
  },
  {
    id: 'vintage-suit',
    bn: 'পুরনো আমলের স্যুট',
    en: 'Vintage three-piece suit',
    price: 2500,
    tone: 'formal',
    look: { style: 'shirt', top: 0x6b5a45, bottom: 0x4a3a2d, accent: 0xc9a64a },
  },
  {
    id: 'casual-tee',
    bn: 'টি-শার্ট আর জিন্স',
    en: 'Tee and jeans',
    price: 350,
    tone: 'casual',
    look: { style: 'tshirt', top: 0xe0a31a, bottom: 0x2a3a66, accent: 0xf4efe0 },
  },
];

export const OUTFIT_BY_ID: Readonly<Record<string, Outfit>> = Object.fromEntries(
  OUTFITS.map((o) => [o.id, o]),
);

/** Tone of the clothes you wear; the free everyday clothes read as plain. */
export function toneOf(id: string): OutfitTone {
  return OUTFIT_BY_ID[id]?.tone ?? 'plain';
}

/** Price after reputation: up to 20% off for a beloved face, up to 20% more for a notorious one. */
export function outfitPrice(price: number, reputation: number): number {
  const rep = Math.min(100, Math.max(-100, Number.isFinite(reputation) ? reputation : 0));
  return Math.max(1, Math.round(price * (1 - (rep / 100) * 0.2)));
}

export type BuyResult =
  | { ok: true; cost: number }
  | { ok: false; reason: 'unknown' | 'owned' | 'no-money' };

export interface OutfitWallet {
  money(): number;
  spend(n: number): boolean;
}

export interface OutfitRow {
  id: string;
  bn: string;
  en: string;
  price: number;
  owned: boolean;
  equipped: boolean;
}

export class OutfitBook {
  private readonly owned = new Set<string>();
  private worn = EVERYDAY_ID;

  constructor(private readonly kv: KV | null = defaultKV()) {
    const raw = loadJson(kv, OUTFITS_KEY);
    if (isRec(raw)) {
      if (Array.isArray(raw.owned))
        for (const id of raw.owned)
          if (typeof id === 'string' && OUTFIT_BY_ID[id]) this.owned.add(id);
      if (typeof raw.equipped === 'string' && this.has(raw.equipped)) this.worn = raw.equipped;
    }
  }

  has(id: string): boolean {
    return id === EVERYDAY_ID || this.owned.has(id);
  }

  get equipped(): string {
    return this.worn;
  }

  get ownedIds(): string[] {
    return [...this.owned];
  }

  /** Buys an outfit at the reputation price; it is not worn until equipped. */
  buy(id: string, wallet: OutfitWallet, reputation = 0): BuyResult {
    const o = OUTFIT_BY_ID[id];
    if (!o) return { ok: false, reason: 'unknown' };
    if (this.owned.has(id)) return { ok: false, reason: 'owned' };
    const cost = outfitPrice(o.price, reputation);
    if (wallet.money() < cost || !wallet.spend(cost)) return { ok: false, reason: 'no-money' };
    this.owned.add(id);
    this.save();
    return { ok: true, cost };
  }

  /** Wears an outfit you own (or the free everyday clothes). */
  equip(id: string): boolean {
    if (!this.has(id)) return false;
    this.worn = id;
    this.save();
    return true;
  }

  rows(reputation = 0): OutfitRow[] {
    return [
      {
        id: EVERYDAY_ID,
        bn: 'রোজকার জামাকাপড়',
        en: 'Everyday clothes',
        price: 0,
        owned: true,
        equipped: this.worn === EVERYDAY_ID,
      },
      ...OUTFITS.map((o) => ({
        id: o.id,
        bn: o.bn,
        en: o.en,
        price: outfitPrice(o.price, reputation),
        owned: this.owned.has(o.id),
        equipped: this.worn === o.id,
      })),
    ];
  }

  private save(): void {
    saveJson(this.kv, OUTFITS_KEY, { owned: [...this.owned], equipped: this.worn });
  }
}
