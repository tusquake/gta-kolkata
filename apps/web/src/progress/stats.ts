import { KEY_PREFIX, defaultKV, isRec, loadJson, num, saveJson, type Bi, type KV } from './store';

export const STATS_KEY = `${KEY_PREFIX}stats`;

export const STAT_KEYS = [
  'distanceWalked',
  'distanceDriven',
  'secondsPlayed',
  'fights',
  'foodEaten',
  'photos',
  'missions',
  'cheatsUsed',
  'postcards',
  'moneyEarned',
  'moneySpent',
  'bestStreak',
] as const;
export type StatKey = (typeof STAT_KEYS)[number];

export const STAT_LABELS: Record<StatKey, Bi> = {
  distanceWalked: { bn: 'হেঁটেছ (মিটার)', en: 'Distance walked' },
  distanceDriven: { bn: 'চালিয়েছ (মিটার)', en: 'Distance driven' },
  secondsPlayed: { bn: 'খেলার সময়', en: 'Time played' },
  fights: { bn: 'জেতা মারামারি', en: 'Fights won' },
  foodEaten: { bn: 'খাবার খেয়েছ', en: 'Food eaten' },
  photos: { bn: 'ছবি তুলেছ', en: 'Photos taken' },
  missions: { bn: 'মিশন শেষ', en: 'Missions done' },
  cheatsUsed: { bn: 'চিট ব্যবহার', en: 'Cheats used' },
  postcards: { bn: 'পোস্টকার্ড পেয়েছ', en: 'Postcards found' },
  moneyEarned: { bn: 'আয় (₹)', en: 'Money earned' },
  moneySpent: { bn: 'খরচ (₹)', en: 'Money spent' },
  bestStreak: { bn: 'সেরা ধারা (দিন)', en: 'Best daily streak' },
};

export function formatDistance(m: number): string {
  return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`;
}

export function formatPlayTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0
    ? `${h}h ${String(m).padStart(2, '0')}m`
    : `${m}m ${String(s % 60).padStart(2, '0')}s`;
}

/** Lifetime counters, persisted (throttled) in localStorage. */
export class Stats {
  private readonly v: Record<StatKey, number> = Object.fromEntries(
    STAT_KEYS.map((k) => [k, 0]),
  ) as Record<StatKey, number>;
  private lastMoney: number | null = null;
  private dirty = false;
  private sinceSave = 0;

  constructor(private readonly kv: KV | null = defaultKV()) {
    const raw = loadJson(kv, STATS_KEY);
    if (isRec(raw)) for (const k of STAT_KEYS) this.v[k] = num(raw[k]);
  }

  get(k: StatKey): number {
    return this.v[k];
  }

  add(k: StatKey, n = 1): void {
    if (!(n > 0) || !Number.isFinite(n)) return;
    this.v[k] += n;
    this.dirty = true;
  }

  /** Keeps the largest value seen (best streak). */
  max(k: StatKey, n: number): void {
    if (Number.isFinite(n) && n > this.v[k]) {
      this.v[k] = n;
      this.dirty = true;
    }
  }

  /** Feeds the current money: rises count as earned, falls as spent. Returns the delta. */
  trackMoney(money: number): number {
    if (!Number.isFinite(money)) return 0;
    const prev = this.lastMoney;
    this.lastMoney = money;
    if (prev === null) return 0;
    const d = money - prev;
    if (d > 0) this.add('moneyEarned', d);
    else if (d < 0) this.add('moneySpent', -d);
    return d;
  }

  /** Resets the money baseline (after loading a save) without counting the jump. */
  resetMoneyBaseline(money: number): void {
    this.lastMoney = money;
  }

  /** Call every frame: writes to storage at most every `every` seconds when something changed. */
  tick(dt: number, every = 5): void {
    this.sinceSave += dt;
    if (this.dirty && this.sinceSave >= every) this.flush();
  }

  flush(): void {
    this.sinceSave = 0;
    if (!this.dirty) return;
    this.dirty = false;
    saveJson(this.kv, STATS_KEY, this.v);
  }

  toJSON(): Record<StatKey, number> {
    return { ...this.v };
  }

  restore(raw: unknown): void {
    if (isRec(raw)) for (const k of STAT_KEYS) this.v[k] = num(raw[k]);
    this.dirty = true;
    this.flush();
  }
}
