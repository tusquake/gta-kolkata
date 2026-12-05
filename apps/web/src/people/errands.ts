/**
 * P07 Random errands (pure): a friendly stranger asks for a tiny favour ("bring me a cha from that
 * stall", "tell my friend at X I'm late"). `generateErrand` is deterministic by seed; `ErrandState`
 * is the state machine (idle -> offered -> active -> done/failed) and allows one errand at a time.
 */

export interface Bi {
  bn: string;
  en: string;
}

export interface Place {
  id: string;
  name: Bi;
  x: number;
  z: number;
}

export interface Stall {
  x: number;
  z: number;
  /** 0 chai, 1 sweet shop, 2 phuchka (see world/landmarks/streetLife.ts). */
  type: number;
}

export type ErrandKind = 'fetch-cha' | 'fetch-sweets' | 'message';

export interface ErrandStop {
  x: number;
  z: number;
  action: 'pickup' | 'deliver';
  label: Bi;
}

export interface Errand {
  id: string;
  kind: ErrandKind;
  title: Bi;
  giver: { x: number; z: number };
  stops: ErrandStop[];
  /** Rupees and a small reputation gain. */
  reward: number;
  rep: number;
  /** Seconds to finish. */
  timeLimit: number;
}

export const OFFER_SECONDS = 20;
export const OFFER_COOLDOWN = 150;
export const ARRIVE_RADIUS = 3.2;
export const ERRAND_MIN_DIST = 40;
export const ERRAND_MAX_DIST = 220;

/** Small deterministic PRNG (mulberry32). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z);

const inRange = <T extends { x: number; z: number }>(
  list: readonly T[],
  from: T | { x: number; z: number },
) =>
  list.filter((p) => {
    const d = dist(p, from);
    return d >= ERRAND_MIN_DIST && d <= ERRAND_MAX_DIST;
  });

/**
 * Builds an errand for a giver standing at `giver`. Returns null when nothing suitable is in
 * range. The same seed and inputs always give the same errand.
 */
export function generateErrand(
  seed: number,
  giver: { x: number; z: number },
  stalls: readonly Stall[],
  places: readonly Place[],
): Errand | null {
  const rng = seeded(seed);
  const pick = <T>(l: readonly T[]): T => l[Math.min(l.length - 1, Math.floor(rng() * l.length))]!;
  const chai = inRange(
    stalls.filter((s) => s.type === 0),
    giver,
  );
  const sweets = inRange(
    stalls.filter((s) => s.type === 1),
    giver,
  );
  const friends = inRange(places, giver);
  const kinds: ErrandKind[] = [];
  if (chai.length) kinds.push('fetch-cha', 'fetch-cha');
  if (sweets.length) kinds.push('fetch-sweets');
  if (friends.length) kinds.push('message');
  if (!kinds.length) return null;
  const kind = pick(kinds);
  const id = `errand-${seed >>> 0}`;
  const back: ErrandStop = {
    x: giver.x,
    z: giver.z,
    action: 'deliver',
    label: { bn: 'যাঁর কাজ তাঁর কাছে ফিরে যাও', en: 'Take it back to the person who asked' },
  };
  if (kind === 'fetch-cha' || kind === 'fetch-sweets') {
    const s = pick(kind === 'fetch-cha' ? chai : sweets);
    const tea = kind === 'fetch-cha';
    const there = dist(s, giver);
    return {
      id,
      kind,
      title: tea
        ? { bn: 'এক ভাঁড় চা এনে দাও', en: 'Fetch a cup of cha' }
        : { bn: 'মিষ্টির দোকান থেকে সন্দেশ আনো', en: 'Fetch sandesh from the sweet shop' },
      giver: { x: giver.x, z: giver.z },
      stops: [
        {
          x: s.x,
          z: s.z,
          action: 'pickup',
          label: tea
            ? { bn: 'চায়ের দোকান', en: 'The tea stall' }
            : { bn: 'মিষ্টির দোকান', en: 'The sweet shop' },
        },
        back,
      ],
      reward: 30 + Math.round(there / 10) * 2 + Math.floor(rng() * 3) * 5,
      rep: 2,
      timeLimit: Math.round(120 + there * 2.5),
    };
  }
  const p = pick(friends);
  const there = dist(p, giver);
  return {
    id,
    kind,
    title: { bn: 'বন্ধুকে খবর দাও', en: `Tell my friend at ${p.name.en} I'm late` },
    giver: { x: giver.x, z: giver.z },
    stops: [
      {
        x: p.x,
        z: p.z,
        action: 'deliver',
        label: { bn: p.name.bn, en: p.name.en },
      },
    ],
    reward: 40 + Math.round(there / 10) * 2 + Math.floor(rng() * 3) * 5,
    rep: 3,
    timeLimit: Math.round(150 + there * 2.5),
  };
}

export type ErrandPhase = 'idle' | 'offered' | 'active';

export type ErrandEvent =
  | { type: 'offered'; errand: Errand }
  | { type: 'accepted'; errand: Errand }
  | { type: 'declined' }
  | { type: 'stage'; errand: Errand; index: number; stop: ErrandStop }
  | { type: 'complete'; errand: Errand }
  | { type: 'failed'; errand: Errand };

/** State machine for the single active errand. */
export class ErrandState {
  phase: ErrandPhase = 'idle';
  errand: Errand | null = null;
  stage = 0;
  /** Seconds left (active) or until the offer lapses (offered). */
  timer = 0;
  /** Seconds before another offer may be made. */
  cooldown = OFFER_COOLDOWN * 0.5;
  completed = 0;

  /** Makes an offer. Refused (false) while another errand is offered/active or cooling down. */
  offer(e: Errand): boolean {
    if (this.phase !== 'idle' || this.cooldown > 0) return false;
    this.phase = 'offered';
    this.errand = e;
    this.stage = 0;
    this.timer = OFFER_SECONDS;
    return true;
  }

  accept(): ErrandEvent | null {
    if (this.phase !== 'offered' || !this.errand) return null;
    this.phase = 'active';
    this.timer = this.errand.timeLimit;
    return { type: 'accepted', errand: this.errand };
  }

  decline(): ErrandEvent | null {
    if (this.phase !== 'offered') return null;
    this.reset(OFFER_COOLDOWN * 0.5);
    return { type: 'declined' };
  }

  /** The next place to go to, or null when there is no active errand. */
  get target(): ErrandStop | null {
    return this.phase === 'active' && this.errand ? (this.errand.stops[this.stage] ?? null) : null;
  }

  update(dt: number, player: { x: number; z: number }): ErrandEvent[] {
    const out: ErrandEvent[] = [];
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.phase === 'offered') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.reset(OFFER_COOLDOWN * 0.5);
        out.push({ type: 'declined' });
      }
    } else if (this.phase === 'active' && this.errand) {
      this.timer -= dt;
      const stop = this.errand.stops[this.stage];
      if (stop && dist(player, stop) <= ARRIVE_RADIUS) {
        const index = this.stage++;
        if (this.stage >= this.errand.stops.length) {
          const errand = this.errand;
          this.completed++;
          this.reset(OFFER_COOLDOWN);
          out.push({ type: 'complete', errand });
          return out;
        }
        out.push({ type: 'stage', errand: this.errand, index, stop });
      } else if (this.timer <= 0) {
        const errand = this.errand;
        this.reset(OFFER_COOLDOWN);
        out.push({ type: 'failed', errand });
      }
    }
    return out;
  }

  /** Drop the current errand (for example when the player is arrested). */
  abandon(): ErrandEvent | null {
    if (this.phase !== 'active' || !this.errand) return null;
    const errand = this.errand;
    this.reset(OFFER_COOLDOWN);
    return { type: 'failed', errand };
  }

  private reset(cooldown: number): void {
    this.phase = 'idle';
    this.errand = null;
    this.stage = 0;
    this.timer = 0;
    this.cooldown = cooldown;
  }
}
