/**
 * Daily challenge: one small goal per local date, the same for everyone on that date. Pure
 * generator (seeded from the date string) + progress state, persisted in localStorage.
 */

export type ChallengeKind = 'deliver' | 'landmarks' | 'minigame' | 'food';

export interface NamedPlace {
  id: string;
  bengali: string;
  english: string;
  x: number;
  z: number;
}

export interface Challenge {
  date: string;
  kind: ChallengeKind;
  bengali: string;
  english: string;
  /** Items / landmarks / foods needed. */
  target: number;
  /** For 'deliver': all items must be delivered within this many seconds of the first one. */
  windowSeconds?: number;
  /** For 'landmarks': the places to visit, in order. */
  places?: NamedPlace[];
}

/** 'YYYY-MM-DD' in local time. */
export function dateKey(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** FNV-1a hash of a string to a 32-bit seed. */
export function hashSeed(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: small seeded PRNG returning [0, 1). */
export function seededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const KINDS: ChallengeKind[] = ['deliver', 'landmarks', 'minigame', 'food'];
const mmss = (s: number): string =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export { mmss as formatDuration };

/** Picks three landmarks in order, each leg preferring places within ~900 m of the last. */
function pickPlaces(pool: readonly NamedPlace[], rng: () => number): NamedPlace[] {
  const left = [...pool];
  const out: NamedPlace[] = [];
  while (out.length < 3 && left.length) {
    const prev = out[out.length - 1];
    const near = prev ? left.filter((p) => Math.hypot(p.x - prev.x, p.z - prev.z) < 900) : left;
    const from = near.length ? near : left;
    const pick = from[Math.floor(rng() * from.length)]!;
    out.push(pick);
    left.splice(left.indexOf(pick), 1);
  }
  return out;
}

/** The challenge for a date. Same date and pool give the same challenge. */
export function generateChallenge(date: string, pool: readonly NamedPlace[]): Challenge {
  const rng = seededRng(hashSeed(`gta-kolkata-daily:${date}`));
  let kind = KINDS[Math.floor(rng() * KINDS.length)]!;
  if (kind === 'landmarks' && pool.length < 3) kind = 'food';
  switch (kind) {
    case 'deliver': {
      const target = 2 + Math.floor(rng() * 3);
      const windowSeconds = 300 + Math.floor(rng() * 7) * 60;
      return {
        date,
        kind,
        target,
        windowSeconds,
        bengali: `${windowSeconds / 60} মিনিটের মধ্যে ${target}টি জিনিস পৌঁছে দাও`,
        english: `Deliver ${target} items within ${windowSeconds / 60} min`,
      };
    }
    case 'landmarks': {
      const places = pickPlaces(pool, rng);
      return {
        date,
        kind,
        target: places.length,
        places,
        bengali: `ক্রমানুসারে যাও: ${places.map((p) => p.bengali).join(' → ')}`,
        english: `Visit in order: ${places.map((p) => p.english).join(' → ')}`,
      };
    }
    case 'minigame':
      return {
        date,
        kind,
        target: 1,
        bengali: 'একটি মিনি-গেম জেতো',
        english: 'Win a mini-game',
      };
    default:
      return {
        date,
        kind: 'food',
        target: 3,
        bengali: 'তিনটি আলাদা খাবার খাও',
        english: 'Eat 3 different foods',
      };
  }
}

/** Distance (m) within which a landmark counts as visited. */
export const PLACE_RADIUS = 45;

export interface DailySnapshot {
  date: string;
  progress: number;
  foods: string[];
  /** Active seconds since the first progress of the current attempt. */
  elapsed: number;
  started: boolean;
  done: boolean;
  /** Seconds taken when it was completed. */
  result: number | null;
  /** Used by 'deliver': seconds since the first delivery. */
  windowElapsed: number;
}

/** Progress through today's challenge. The clock starts at the first bit of progress. */
export class DailyChallengeState {
  progress = 0;
  elapsed = 0;
  started = false;
  done = false;
  result: number | null = null;
  private readonly foods = new Set<string>();

  constructor(
    readonly challenge: Challenge,
    saved?: Partial<DailySnapshot> | null,
  ) {
    if (saved && saved.date === challenge.date) {
      this.progress = clampInt(saved.progress, 0, challenge.target);
      this.elapsed = Math.max(0, Number(saved.elapsed) || 0);
      this.started = saved.started === true;
      this.done = saved.done === true;
      this.result = typeof saved.result === 'number' ? saved.result : null;
      for (const f of saved.foods ?? []) if (typeof f === 'string') this.foods.add(f);
    }
  }

  get changedSinceSave(): boolean {
    return this.dirty;
  }
  private dirty = false;

  private bump(): void {
    this.dirty = true;
    if (!this.started) this.started = true;
    if (this.progress >= this.challenge.target && !this.done) {
      this.done = true;
      this.result = Math.round(this.elapsed);
    }
  }

  /** Advances the clock (call with play time only). */
  update(dt: number): void {
    if (!this.started || this.done) return;
    this.elapsed += dt;
    const w = this.challenge.windowSeconds;
    if (w !== undefined && this.elapsed > w && this.progress > 0) {
      // Too slow: start the attempt again.
      this.progress = 0;
      this.elapsed = 0;
      this.started = false;
      this.dirty = true;
    }
  }

  /** A game event string (see missions/events.ts). Returns true when progress changed. */
  onEvent(event: string): boolean {
    if (this.done) return false;
    const c = this.challenge;
    if (c.kind === 'deliver' && event.startsWith('delivered:')) {
      this.progress++;
    } else if (c.kind === 'minigame' && /^minigame:[^:]+:win$/.test(event)) {
      this.progress++;
    } else if (c.kind === 'food' && event.startsWith('ate:')) {
      const id = event.slice(4);
      if (!id || this.foods.has(id)) return false;
      this.foods.add(id);
      this.progress = this.foods.size;
    } else return false;
    this.bump();
    return true;
  }

  /** Call with the id of the landmark the player is at (null when not at any). */
  onAtPlace(id: string | null): boolean {
    const c = this.challenge;
    if (this.done || c.kind !== 'landmarks' || !id || !c.places) return false;
    if (c.places[this.progress]?.id !== id) return false;
    this.progress++;
    this.bump();
    return true;
  }

  /** The next landmark to visit, for the chip. */
  get nextPlace(): NamedPlace | null {
    const c = this.challenge;
    return c.kind === 'landmarks' && !this.done ? (c.places?.[this.progress] ?? null) : null;
  }

  markSaved(): void {
    this.dirty = false;
  }

  snapshot(): DailySnapshot {
    return {
      date: this.challenge.date,
      progress: this.progress,
      foods: [...this.foods],
      elapsed: this.elapsed,
      started: this.started,
      done: this.done,
      result: this.result,
      windowElapsed: this.elapsed,
    };
  }

  /** Copy-paste text, e.g. "GTA Kolkata Daily 2026-12-05 ✓ 2:41". */
  shareText(): string {
    return shareText(this.challenge.date, this.done, this.result);
  }
}

export function shareText(date: string, done: boolean, seconds: number | null): string {
  return `GTA Kolkata Daily ${date} ${done && seconds !== null ? `✓ ${mmss(seconds)}` : '…'}`;
}

function clampInt(v: unknown, lo: number, hi: number): number {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo;
}

const STORE_KEY = 'gta-kolkata:daily';

export interface DailyStore {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

/** Loads today's state from storage (ignores an older day's data). Never throws. */
export function loadDaily(challenge: Challenge, store: DailyStore | null): DailyChallengeState {
  try {
    const raw = JSON.parse(store?.getItem(STORE_KEY) ?? 'null') as Partial<DailySnapshot> | null;
    return new DailyChallengeState(challenge, raw);
  } catch {
    return new DailyChallengeState(challenge);
  }
}

export function saveDaily(state: DailyChallengeState, store: DailyStore | null): void {
  try {
    store?.setItem(STORE_KEY, JSON.stringify(state.snapshot()));
    state.markSaved();
  } catch {
    /* storage blocked: progress just is not remembered */
  }
}
