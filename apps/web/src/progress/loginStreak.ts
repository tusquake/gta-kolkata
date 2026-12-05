import { KEY_PREFIX, defaultKV, isRec, loadJson, num, saveJson, type KV } from './store';

export const STREAK_KEY = `${KEY_PREFIX}streak`;

/** 'YYYY-MM-DD' in local time. */
export function localDay(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Whole calendar days from `a` to `b` ('YYYY-MM-DD'), DST-safe. NaN for bad input. */
export function daysBetween(a: string, b: string): number {
  const pa = /^(\d{4})-(\d{2})-(\d{2})$/.exec(a);
  const pb = /^(\d{4})-(\d{2})-(\d{2})$/.exec(b);
  if (!pa || !pb) return NaN;
  const ua = Date.UTC(+pa[1]!, +pa[2]! - 1, +pa[3]!);
  const ub = Date.UTC(+pb[1]!, +pb[2]! - 1, +pb[3]!);
  return Math.round((ub - ua) / 86_400_000);
}

export interface StreakReward {
  money: number;
  xp: number;
}

/** Day 1 is small; a weekly cycle climbs to a big day 7, then starts the climb again. */
export function streakReward(streak: number): StreakReward {
  const step = (Math.max(1, Math.floor(streak)) - 1) % 7;
  const bonus = step === 6 ? 1.5 : 1;
  return { money: Math.round((50 + 40 * step) * bonus), xp: Math.round((30 + 20 * step) * bonus) };
}

export type ClaimResult =
  | { kind: 'claimed'; streak: number; best: number; reward: StreakReward; resetFrom: number }
  | { kind: 'already'; streak: number; best: number };

/** Consecutive local days played. The clock is injected so tests need no real time. */
export class LoginStreak {
  private last = '';
  private count = 0;
  private bestEver = 0;

  constructor(
    private readonly now: () => Date = () => new Date(),
    private readonly kv: KV | null = defaultKV(),
  ) {
    const raw = loadJson(kv, STREAK_KEY);
    if (isRec(raw)) {
      this.last = typeof raw.last === 'string' ? raw.last : '';
      this.count = Math.floor(num(raw.count, 0, 1e5));
      this.bestEver = Math.max(this.count, Math.floor(num(raw.best, 0, 1e5)));
    }
  }

  get streak(): number {
    return this.count;
  }
  get best(): number {
    return this.bestEver;
  }
  get lastDay(): string {
    return this.last;
  }

  /** Streak as it stands today: a missed day shows 0 until the next claim. */
  current(): number {
    if (!this.last) return 0;
    const gap = daysBetween(this.last, localDay(this.now()));
    return gap === 0 || gap === 1 ? this.count : 0;
  }

  /** Once per local day: extends or restarts the streak and returns the reward. */
  claim(): ClaimResult {
    const today = localDay(this.now());
    if (this.last === today) return { kind: 'already', streak: this.count, best: this.bestEver };
    const gap = this.last ? daysBetween(this.last, today) : NaN;
    // A clock set back counts as a restart rather than a free streak.
    const resetFrom = gap === 1 ? 0 : this.count;
    this.count = gap === 1 ? this.count + 1 : 1;
    this.last = today;
    this.bestEver = Math.max(this.bestEver, this.count);
    saveJson(this.kv, STREAK_KEY, { last: this.last, count: this.count, best: this.bestEver });
    return {
      kind: 'claimed',
      streak: this.count,
      best: this.bestEver,
      reward: streakReward(this.count),
      resetFrom,
    };
  }
}
