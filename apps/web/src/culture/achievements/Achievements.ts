import {
  ACHIEVEMENTS,
  ACHIEVEMENT_BY_ID,
  COUNTER_IDS,
  type AchievementDef,
  type CounterId,
} from './defs';
import {
  STORAGE_PREFIX,
  defaultStorage,
  isNum,
  isObj,
  readJson,
  writeJson,
  type KV,
} from '../storage';

export const ACHIEVEMENTS_STORAGE_KEY = `${STORAGE_PREFIX}achievements`;
const MAX_COUNTER = 1_000_000;

export interface AchievementProgress {
  current: number;
  target: number;
  /** 0..1 */
  fraction: number;
  unlocked: boolean;
}

export interface AchievementsOptions {
  storage?: KV;
  onUnlock?: (def: AchievementDef) => void;
}

export type UnlockListener = (def: AchievementDef) => void;

/** "Pran-er Kotha": achievements with counters, thresholds, events and persistence. */
export class Achievements {
  private readonly done = new Map<string, number>();
  private readonly counters = new Map<CounterId, number>();
  private readonly listeners = new Set<UnlockListener>();
  private readonly storage: KV | undefined;

  constructor(opts: AchievementsOptions = {}) {
    this.storage = opts.storage ?? defaultStorage();
    if (opts.onUnlock) this.listeners.add(opts.onUnlock);
    this.load();
  }

  list(): AchievementDef[] {
    return [...ACHIEVEMENTS];
  }

  unlocked(): AchievementDef[] {
    return ACHIEVEMENTS.filter((a) => this.done.has(a.id));
  }

  isUnlocked(id: string): boolean {
    return this.done.has(id);
  }

  /** Subscribes to unlock events; returns an unsubscribe function. */
  subscribe(fn: UnlockListener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Unlocks by id (manual achievements). True only when newly unlocked; unknown ids are ignored. */
  unlock(id: string, now: number = Date.now()): boolean {
    const def = ACHIEVEMENT_BY_ID[id];
    if (!def || this.done.has(id)) return false;
    this.done.set(id, now);
    this.save();
    for (const fn of [...this.listeners]) fn(def);
    return true;
  }

  counter(id: CounterId): number {
    return this.counters.get(id) ?? 0;
  }

  /** Adds to a progress counter and unlocks any achievement whose threshold is reached. */
  increment(id: CounterId, by = 1): AchievementDef[] {
    if (!isNum(by) || by <= 0) return [];
    return this.setCounter(id, this.counter(id) + by);
  }

  /** Sets a counter to an absolute value (never lowers it), e.g. the number of landmarks found. */
  setCounter(id: CounterId, value: number): AchievementDef[] {
    if (!COUNTER_IDS.includes(id) || !isNum(value)) return [];
    const v = Math.min(MAX_COUNTER, Math.max(this.counter(id), Math.floor(value)));
    this.counters.set(id, v);
    const newly: AchievementDef[] = [];
    for (const a of ACHIEVEMENTS) {
      if (a.counter === id && a.threshold !== undefined && v >= a.threshold && this.unlock(a.id))
        newly.push(a);
    }
    this.save();
    return newly;
  }

  progress(id: string): AchievementProgress | undefined {
    const def = ACHIEVEMENT_BY_ID[id];
    if (!def) return undefined;
    const unlocked = this.done.has(id);
    if (!def.counter || def.threshold === undefined) {
      return { current: unlocked ? 1 : 0, target: 1, fraction: unlocked ? 1 : 0, unlocked };
    }
    const current = Math.min(this.counter(def.counter), def.threshold);
    return { current, target: def.threshold, fraction: current / def.threshold, unlocked };
  }

  save(): boolean {
    return writeJson(this.storage, ACHIEVEMENTS_STORAGE_KEY, {
      version: 1,
      unlocked: Object.fromEntries(this.done),
      counters: Object.fromEntries(this.counters),
    });
  }

  private load(): void {
    const raw = readJson(this.storage, ACHIEVEMENTS_STORAGE_KEY);
    if (!isObj(raw) || raw.version !== 1) return;
    if (isObj(raw.unlocked)) {
      for (const [id, ts] of Object.entries(raw.unlocked)) {
        if (ACHIEVEMENT_BY_ID[id] && isNum(ts)) this.done.set(id, ts);
      }
    }
    if (isObj(raw.counters)) {
      for (const id of COUNTER_IDS) {
        const v = raw.counters[id];
        if (isNum(v) && v > 0) this.counters.set(id, Math.min(MAX_COUNTER, Math.floor(v)));
      }
    }
  }
}
