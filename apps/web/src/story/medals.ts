import type { MissionDef } from '../missions/runner';
import { KEY_PREFIX, defaultKV, isRec, loadJson, saveJson, type KV } from '../progress/store';

/**
 * Medals for replayable missions (pure). Finishing a mission records the time and score; the
 * bronze, silver and gold thresholds come from a "par" time derived from the mission itself: its
 * own time limit when it has one, else an estimate from the route and the waiting in its steps.
 * A replay pays half the reward (MissionRunner already does that) and can only improve a medal.
 */
export const MEDAL_KEY = `${KEY_PREFIX}medals`;
export type Medal = 'gold' | 'silver' | 'bronze';

export const WALK_MPS = 6;
export const DRIVE_MPS = 11;
/** Silver / bronze allow this many times the par time. */
export const SILVER_FACTOR = 1.5;
export const BRONZE_FACTOR = 3;
/** Missions with a time limit award gold within this share of the limit. */
export const LIMIT_GOLD_SHARE = 0.55;
export const MIN_PAR = 20;

const dist = (a: { x: number; z: number }, b: { x: number; z: number }): number =>
  Math.hypot(a.x - b.x, a.z - b.z);

/** Par time in seconds. */
export function parSeconds(def: MissionDef): number {
  if (def.timeLimit !== undefined)
    return Math.max(MIN_PAR, Math.round(def.timeLimit * LIMIT_GOLD_SHARE));
  let pos = { x: def.start.x, z: def.start.z };
  let t = 0;
  for (const s of def.steps) {
    const mps = s.vehicle ? DRIVE_MPS : WALK_MPS;
    switch (s.kind) {
      case 'goto':
      case 'dwell':
        if (s.target) {
          t += dist(pos, s.target) / mps;
          pos = { x: s.target.x, z: s.target.z };
        }
        t += s.kind === 'dwell' ? (s.seconds ?? 1) : 3;
        break;
      case 'collect': {
        const left = [...(s.points ?? [])];
        while (left.length) {
          let bi = 0;
          let bd = Infinity;
          left.forEach((p, i) => {
            const d = dist(pos, p);
            if (d < bd) {
              bd = d;
              bi = i;
            }
          });
          const p = left.splice(bi, 1)[0]!;
          t += bd / mps + 2;
          pos = { x: p.x, z: p.z };
        }
        break;
      }
      case 'timer':
        t += s.seconds ?? 1;
        break;
      case 'chase':
        t += (s.seconds ?? 3) + 10;
        break;
      case 'event':
        t += 20 * (s.count ?? 1);
        break;
    }
  }
  return Math.max(MIN_PAR, Math.round(t * 1.2));
}

export interface MedalThresholds {
  gold: number;
  silver: number;
  bronze: number;
}

export function thresholds(def: MissionDef): MedalThresholds {
  const par = parSeconds(def);
  return {
    gold: par,
    silver: Math.round(par * SILVER_FACTOR),
    bronze: Math.round(par * BRONZE_FACTOR),
  };
}

/** The medal a finishing time earns, or null when slower than the bronze mark. */
export function medalFor(def: MissionDef, seconds: number): Medal | null {
  const th = thresholds(def);
  if (seconds <= th.gold) return 'gold';
  if (seconds <= th.silver) return 'silver';
  if (seconds <= th.bronze) return 'bronze';
  return null;
}

const RANK: Record<Medal, number> = { bronze: 1, silver: 2, gold: 3 };
export const betterMedal = (a: Medal | null, b: Medal | null): Medal | null =>
  (a ? RANK[a] : 0) >= (b ? RANK[b] : 0) ? a : b;

export const MEDAL_LABEL: Record<Medal, { icon: string; en: string; bn: string }> = {
  gold: { icon: '🥇', en: 'Gold', bn: 'সোনা' },
  silver: { icon: '🥈', en: 'Silver', bn: 'রুপো' },
  bronze: { icon: '🥉', en: 'Bronze', bn: 'ব্রোঞ্জ' },
};

export interface MedalRecord {
  bestTime: number;
  bestScore: number;
  medal: Medal | null;
  plays: number;
}

export interface RecordResult {
  medal: Medal | null;
  /** The medal is better than any before. */
  upgraded: boolean;
  newBest: boolean;
  record: MedalRecord;
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export class MedalBook {
  private readonly rec = new Map<string, MedalRecord>();
  private dirty = false;

  constructor(private readonly kv: KV | null = defaultKV()) {
    const raw = loadJson(kv, MEDAL_KEY);
    if (!isRec(raw)) return;
    for (const [id, r] of Object.entries(raw)) {
      if (!isRec(r)) continue;
      const bt = r.bestTime;
      const bs = r.bestScore;
      const m = r.medal;
      const pl = r.plays;
      if (typeof bt !== 'number' || !Number.isFinite(bt)) continue;
      this.rec.set(id, {
        bestTime: bt,
        bestScore: typeof bs === 'number' && Number.isFinite(bs) ? bs : 0,
        medal: m === 'gold' || m === 'silver' || m === 'bronze' ? m : null,
        plays: typeof pl === 'number' && Number.isFinite(pl) ? pl : 1,
      });
    }
  }

  get(id: string): MedalRecord | null {
    return this.rec.get(id) ?? null;
  }

  medalOf(id: string): Medal | null {
    return this.rec.get(id)?.medal ?? null;
  }

  /** Records a finished run (first time or replay). */
  record(def: MissionDef, seconds: number, score: number): RecordResult {
    const prev = this.rec.get(def.id) ?? null;
    const medal = medalFor(def, seconds);
    const best = betterMedal(prev?.medal ?? null, medal);
    const newBest = !prev || seconds < prev.bestTime;
    const record: MedalRecord = {
      bestTime: newBest ? seconds : prev!.bestTime,
      bestScore: Math.max(prev?.bestScore ?? 0, score),
      medal: best,
      plays: (prev?.plays ?? 0) + 1,
    };
    this.rec.set(def.id, record);
    this.dirty = true;
    this.flush();
    const upgraded = best !== (prev?.medal ?? null);
    return { medal, upgraded, newBest, record };
  }

  count(): Record<Medal, number> {
    const c: Record<Medal, number> = { gold: 0, silver: 0, bronze: 0 };
    for (const r of this.rec.values()) if (r.medal) c[r.medal]++;
    return c;
  }

  flush(): void {
    if (!this.dirty) return;
    this.dirty = false;
    saveJson(this.kv, MEDAL_KEY, Object.fromEntries(this.rec));
  }
}
