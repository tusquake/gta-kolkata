import { KEY_PREFIX, defaultKV, isRec, loadJson, saveJson, type Bi, type KV } from './store';

export const REP_KEY = `${KEY_PREFIX}reputation`;
export const REP_MIN = -100;
export const REP_MAX = 100;
/** Streets farther than this from every landmark belong to the catch-all zone. */
export const ZONE_RADIUS = 150;
export const STREETS_ZONE = 'streets';

export type RepTier = 'notorious' | 'wary' | 'neutral' | 'liked' | 'beloved';
export type DeedKind = 'mission' | 'stall' | 'help';

export const TIER_LABEL: Record<RepTier, Bi> = {
  notorious: { bn: 'কুখ্যাত', en: 'Notorious' },
  wary: { bn: 'সন্দেহভাজন', en: 'Watched' },
  neutral: { bn: 'অচেনা', en: 'Stranger' },
  liked: { bn: 'পরিচিত মুখ', en: 'Familiar face' },
  beloved: { bn: 'পাড়ার প্রিয়', en: 'Neighbourhood favourite' },
};

const GREETINGS: Record<'cold' | 'neutral' | 'warm', Bi[]> = {
  cold: [
    { bn: 'লোকজন তোমাকে দেখে সরে যাচ্ছে', en: 'People step away as you pass' },
    { bn: 'দোকানদারেরা আড়চোখে দেখছে', en: 'Shopkeepers eye you warily' },
  ],
  neutral: [],
  warm: [
    { bn: 'পাড়ার লোক হাসিমুখে ডাকছে: কেমন আছ?', en: 'The locals wave: how are you keeping?' },
    { bn: 'চায়ের দোকানি মাথা নাড়ল', en: 'The chai-wallah nods hello' },
  ],
};

const clamp = (v: number) => Math.min(REP_MAX, Math.max(REP_MIN, v));

export function tierOf(value: number): RepTier {
  if (value <= -50) return 'notorious';
  if (value <= -15) return 'wary';
  if (value < 15) return 'neutral';
  if (value < 50) return 'liked';
  return 'beloved';
}

/** Neighbourhood for a position: the nearest landmark id within ZONE_RADIUS, else 'streets'. */
export function zoneAt(
  sites: readonly { id: string; x: number; z: number }[],
  x: number,
  z: number,
): string {
  let best = STREETS_ZONE;
  let bd = ZONE_RADIUS;
  for (const s of sites) {
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < bd) {
      bd = d;
      best = s.id;
    }
  }
  return best;
}

const DEED_GAIN: Record<DeedKind, number> = { mission: 8, stall: 2, help: 5 };

/** Per-neighbourhood standing, -100..100. Good deeds raise it, crimes lower it. */
export class Reputation {
  private readonly v = new Map<string, number>();
  private dirty = false;

  constructor(private readonly kv: KV | null = defaultKV()) {
    const raw = loadJson(kv, REP_KEY);
    if (isRec(raw))
      for (const [k, val] of Object.entries(raw))
        if (typeof val === 'number' && Number.isFinite(val)) this.v.set(k, clamp(val));
  }

  get(zone: string): number {
    return this.v.get(zone) ?? 0;
  }

  tier(zone: string): RepTier {
    return tierOf(this.get(zone));
  }

  add(zone: string, delta: number): number {
    if (!Number.isFinite(delta) || delta === 0) return this.get(zone);
    const next = clamp(this.get(zone) + delta);
    if (next === 0) this.v.delete(zone);
    else this.v.set(zone, next);
    this.dirty = true;
    return next;
  }

  goodDeed(zone: string, kind: DeedKind): number {
    return this.add(zone, DEED_GAIN[kind]);
  }

  /** A crime of `chaos` size (the game's chaos amount). Capped so one brawl cannot ruin a district. */
  crime(zone: string, chaos: number): number {
    return this.add(zone, -Math.min(8, Math.max(0, chaos) * 0.5));
  }

  /** Stall price multiplier: 0.9 when beloved, 1.1 when notorious. */
  priceFactor(zone: string): number {
    return Math.round((1 - (this.get(zone) / REP_MAX) * 0.1) * 1000) / 1000;
  }

  /** A line about how people there treat you now, or null when they treat you as a stranger. */
  greeting(zone: string, pick: number = Math.random()): Bi | null {
    const v = this.get(zone);
    const pool = v >= 15 ? GREETINGS.warm : v <= -15 ? GREETINGS.cold : GREETINGS.neutral;
    return pool.length ? pool[Math.min(pool.length - 1, Math.floor(pick * pool.length))]! : null;
  }

  /** Hint for how quickly the police lose patience with you there. */
  policeHint(zone: string): Bi | null {
    const t = this.tier(zone);
    if (t === 'notorious')
      return { bn: 'পুলিশ এখানে তোমার ওপর কড়া নজর রাখছে', en: 'Police here watch you closely' };
    if (t === 'beloved')
      return {
        bn: 'পাড়ার লোকের জন্য পুলিশ একটু নরম',
        en: 'Police go easier on a local favourite',
      };
    return null;
  }

  /** Zones with a non-zero standing, best first. */
  entries(): [string, number][] {
    return [...this.v.entries()].sort((a, b) => b[1] - a[1]);
  }

  flush(): void {
    if (!this.dirty) return;
    this.dirty = false;
    saveJson(this.kv, REP_KEY, Object.fromEntries(this.v));
  }

  toJSON(): Record<string, number> {
    return Object.fromEntries(this.v);
  }

  restore(raw: unknown): void {
    this.v.clear();
    if (isRec(raw))
      for (const [k, val] of Object.entries(raw))
        if (typeof val === 'number' && Number.isFinite(val)) this.v.set(k, clamp(val));
    this.dirty = true;
    this.flush();
  }
}
