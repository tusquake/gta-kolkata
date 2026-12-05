import { KEY_PREFIX, defaultKV, isRec, loadJson, num, saveJson, type Bi, type KV } from './store';

export const XP_KEY = `${KEY_PREFIX}xp`;
export const MAX_LEVEL = 30;

/** XP needed to go from `level` to `level + 1`. */
export function xpCost(level: number): number {
  const l = Math.max(1, Math.floor(level)) - 1;
  return Math.round(100 + 40 * l + 3 * l * l);
}

/** Total XP at which `level` is reached (level 1 = 0). */
export function xpForLevel(level: number): number {
  let total = 0;
  for (let l = 1; l < Math.min(MAX_LEVEL, Math.floor(level)); l++) total += xpCost(l);
  return total;
}

export function levelForXp(xp: number): number {
  let level = 1;
  let left = Math.max(0, xp);
  while (level < MAX_LEVEL && left >= xpCost(level)) {
    left -= xpCost(level);
    level++;
  }
  return level;
}

export type XpSource =
  | 'mission'
  | 'discovery'
  | 'minigame'
  | 'fight'
  | 'photo'
  | 'food'
  | 'daily'
  | 'postcard'
  | 'streak'
  | 'other';

/** Base XP for each source (missions add a little for their cash reward, see missionXp). */
export const XP_AWARD: Record<XpSource, number> = {
  mission: 90,
  discovery: 60,
  minigame: 45,
  fight: 35,
  photo: 20,
  food: 12,
  daily: 200,
  postcard: 25,
  streak: 0,
  other: 0,
};

export const missionXp = (reward: number): number =>
  XP_AWARD.mission + Math.min(150, Math.round(Math.max(0, reward) / 20));

export type PerkKind = 'stamina' | 'garage' | 'tips';

export interface Perk {
  level: number;
  kind: PerkKind;
  /** Fraction (0.08 = 8%). */
  amount: number;
  text: Bi;
}

const perk = (level: number, kind: PerkKind, amount: number, bn: string, en: string): Perk => ({
  level,
  kind,
  amount,
  text: { bn, en },
});

/** Unlocked on reaching the level. Effects add up per kind (see `bonusesAt`). */
export const PERKS: readonly Perk[] = [
  perk(3, 'stamina', 0.08, 'দম বাড়ল: দৌড়ে কম ক্লান্তি', 'Stamina: sprinting tires you 8% less'),
  perk(5, 'garage', 0.05, 'গ্যারেজে ৫% ছাড়', 'Garage: 5% off paint jobs'),
  perk(7, 'tips', 0.1, 'ট্যাক্সিতে বেশি বকশিশ', 'Taxi tips: +10% on taxi pay'),
  perk(10, 'stamina', 0.08, 'আরও দম: আরও ৮%', 'Stamina: another 8%'),
  perk(12, 'garage', 0.05, 'গ্যারেজে আরও ৫% ছাড়', 'Garage: another 5% off'),
  perk(15, 'tips', 0.1, 'বকশিশ আরও বাড়ল', 'Taxi tips: another +10%'),
  perk(18, 'stamina', 0.08, 'দৌড়বাজ: আরও ৮%', 'Stamina: another 8%'),
  perk(20, 'garage', 0.05, 'গ্যারেজে আরও ৫% ছাড়', 'Garage: another 5% off'),
  perk(24, 'tips', 0.15, 'সেরা ট্যাক্সিওয়ালা: +১৫%', 'Taxi tips: another +15%'),
  perk(27, 'stamina', 0.08, 'লৌহ ফুসফুস: আরও ৮%', 'Stamina: another 8%'),
  perk(30, 'garage', 0.1, 'গ্যারেজের মালিকের বন্ধু: আরও ১০%', 'Garage: another 10% off'),
];

export interface Bonuses {
  /** Fraction of sprint stamina drain you no longer pay. */
  staminaSaving: number;
  /** Fraction off garage paint prices. */
  garageDiscount: number;
  /** Extra fraction on taxi pay. */
  taxiTips: number;
}

export function bonusesAt(level: number): Bonuses {
  const b: Bonuses = { staminaSaving: 0, garageDiscount: 0, taxiTips: 0 };
  for (const p of PERKS) {
    if (p.level > level) continue;
    if (p.kind === 'stamina') b.staminaSaving += p.amount;
    else if (p.kind === 'garage') b.garageDiscount += p.amount;
    else b.taxiTips += p.amount;
  }
  return b;
}

export interface XpGain {
  gained: number;
  level: number;
  /** Levels reached by this gain (empty when none). */
  levelUps: number[];
  perks: Perk[];
}

/** Player experience: level 1-30, persisted. Pure apart from localStorage (injectable). */
export class XpState {
  private total = 0;
  private listener: ((gain: XpGain) => void) | null = null;

  constructor(private readonly kv: KV | null = defaultKV()) {
    const raw = loadJson(kv, XP_KEY);
    if (isRec(raw)) this.total = num(raw.total, 0, xpForLevel(MAX_LEVEL) + 1e6);
  }

  onGain(fn: (gain: XpGain) => void): void {
    this.listener = fn;
  }

  get xp(): number {
    return this.total;
  }
  get level(): number {
    return levelForXp(this.total);
  }
  get maxed(): boolean {
    return this.level >= MAX_LEVEL;
  }
  /** XP earned inside the current level. */
  get into(): number {
    return this.total - xpForLevel(this.level);
  }
  /** XP the current level needs in all (0 at the cap). */
  get need(): number {
    return this.maxed ? 0 : xpCost(this.level);
  }
  /** 0..1 progress through the current level (1 at the cap). */
  get fraction(): number {
    return this.maxed ? 1 : Math.min(1, this.into / this.need);
  }
  get bonuses(): Bonuses {
    return bonusesAt(this.level);
  }

  add(amount: number, _source: XpSource = 'other'): XpGain {
    void _source; // kept in the signature for callers and future per-source stats
    const before = this.level;
    const gained = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
    if (gained > 0) {
      this.total += gained;
      saveJson(this.kv, XP_KEY, { total: this.total });
    }
    const after = this.level;
    const levelUps: number[] = [];
    for (let l = before + 1; l <= after; l++) levelUps.push(l);
    const gain: XpGain = {
      gained,
      level: after,
      levelUps,
      perks: PERKS.filter((p) => levelUps.includes(p.level)),
    };
    if (gained > 0) this.listener?.(gain);
    return gain;
  }

  toJSON(): { total: number } {
    return { total: this.total };
  }

  restore(v: unknown): void {
    if (isRec(v)) this.total = num(v.total, 0, xpForLevel(MAX_LEVEL) + 1e6);
    saveJson(this.kv, XP_KEY, { total: this.total });
  }
}
