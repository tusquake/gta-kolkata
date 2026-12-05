import { clamp, dist, isNum, type Bi, type Pt } from './common';

export type Medal = 0 | 1 | 2 | 3; // none, bronze, silver, gold

export interface RaceDef {
  id: string;
  name: Bi;
  /** Checkpoints in order; the first is the start line and the last is the finish. */
  points: Pt[];
}

const race = (id: string, bn: string, en: string, pts: [number, number][]): RaceDef => ({
  id,
  name: { bn, en },
  points: pts.map(([x, z]) => ({ x, z })),
});

/** Five street races over the real road network (points lie on road centre lines). */
export const RACES: readonly RaceDef[] = [
  race('strand-dash', 'স্ট্র্যান্ড ডাশ', 'Strand Dash', [
    [58, -100],
    [58, -200],
    [58, -300],
    [58, -400],
  ]),
  race('park-sprint', 'পার্ক স্প্রিন্ট', 'Park Street Sprint', [
    [58, 190],
    [160, 190],
    [260, 190],
    [360, 190],
    [420, 190],
  ]),
  race('maidan-loop', 'ময়দান লুপ', 'Maidan Loop', [
    [115, 100],
    [235, 90],
    [235, 190],
    [235, 280],
    [115, 280],
    [115, 110],
  ]),
  race('bose-run', 'বোস রোড রান', 'Bose Road Run', [
    [290, -380],
    [290, -250],
    [290, -100],
    [330, 80],
    [330, 250],
    [330, 400],
  ]),
  race('grand-kolkata', 'গ্র্যান্ড কলকাতা', 'Grand Kolkata', [
    [58, -90],
    [235, -90],
    [365, -90],
    [365, -260],
    [235, -260],
    [115, -260],
    [58, -260],
    [58, -100],
  ]),
];

export const raceById = (id: string): RaceDef | undefined => RACES.find((r) => r.id === id);

export const CHECKPOINT_RADIUS = 14;
export const START_RADIUS = 9;

export function raceLength(r: RaceDef): number {
  let n = 0;
  for (let i = 1; i < r.points.length; i++) n += dist(r.points[i - 1]!, r.points[i]!);
  return n;
}

/** Medal times (seconds): average speeds of 17, 14 and 11 m/s over the course length. */
export function medalTimes(r: RaceDef): { gold: number; silver: number; bronze: number } {
  const len = raceLength(r);
  return { gold: len / 17, silver: len / 14, bronze: len / 11 };
}

export function medalFor(r: RaceDef, seconds: number): Medal {
  const t = medalTimes(r);
  return seconds <= t.gold ? 3 : seconds <= t.silver ? 2 : seconds <= t.bronze ? 1 : 0;
}

export const MEDAL_REWARD: Record<1 | 2 | 3, number> = { 1: 300, 2: 700, 3: 1500 };
export const MEDAL_NAME: Record<Medal, Bi> = {
  0: { bn: 'পদক নেই', en: 'No medal' },
  1: { bn: 'ব্রোঞ্জ', en: 'Bronze' },
  2: { bn: 'রুপো', en: 'Silver' },
  3: { bn: 'সোনা', en: 'Gold' },
};

/** Rupees newly earned for improving from medal `before` to `after` (each tier pays once). */
export function medalReward(before: Medal, after: Medal): number {
  let n = 0;
  for (let m = before + 1; m <= after; m++) n += MEDAL_REWARD[m as 1 | 2 | 3];
  return n;
}

// ---------------------------------------------------------------------------------------------
// Ghost recording and playback
// ---------------------------------------------------------------------------------------------

export const GHOST_STEP = 0.25;

/** Flat samples [x, z, heading, x, z, heading, ...] taken every GHOST_STEP seconds. */
export class GhostRecorder {
  readonly samples: number[] = [];
  private acc = GHOST_STEP;

  update(dt: number, x: number, z: number, heading: number): void {
    this.acc += dt;
    if (this.acc >= GHOST_STEP && this.samples.length < 3 * 4 * 600) {
      this.acc = 0;
      this.samples.push(
        Math.round(x * 10) / 10,
        Math.round(z * 10) / 10,
        Math.round(heading * 100) / 100,
      );
    }
  }
}

export interface GhostPose {
  x: number;
  z: number;
  heading: number;
  done: boolean;
}

const lerpAngle = (a: number, b: number, t: number): number => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

/** Pose of a recorded run at time `t` (seconds since the start); null for an empty recording. */
export function ghostAt(samples: readonly number[], t: number): GhostPose | null {
  const n = Math.floor(samples.length / 3);
  if (n === 0) return null;
  const f = Math.max(0, t) / GHOST_STEP;
  const i = Math.floor(f);
  if (i >= n - 1) {
    const k = (n - 1) * 3;
    return { x: samples[k]!, z: samples[k + 1]!, heading: samples[k + 2]!, done: true };
  }
  const u = f - i;
  const a = i * 3;
  const b = a + 3;
  return {
    x: samples[a]! + (samples[b]! - samples[a]!) * u,
    z: samples[a + 1]! + (samples[b + 1]! - samples[a + 1]!) * u,
    heading: lerpAngle(samples[a + 2]!, samples[b + 2]!, u),
    done: false,
  };
}

// ---------------------------------------------------------------------------------------------
// A running race
// ---------------------------------------------------------------------------------------------

export type RacePhase = 'countdown' | 'go' | 'finished';

export type RaceEvent =
  | { type: 'checkpoint'; index: number; total: number }
  | { type: 'finish'; time: number };

/** One attempt: a 3 second countdown, then checkpoints in order, timing only after GO. */
export class RaceRun {
  phase: RacePhase = 'countdown';
  /** Countdown seconds remaining, then race time in seconds after GO. */
  countdown = 3;
  time = 0;
  /** Index of the next checkpoint to hit (point 0 is the start line). */
  next = 1;
  readonly ghost = new GhostRecorder();

  constructor(readonly def: RaceDef) {}

  get nextPoint(): Pt {
    return this.def.points[Math.min(this.next, this.def.points.length - 1)]!;
  }

  update(dt: number, x: number, z: number, heading: number): RaceEvent[] {
    const out: RaceEvent[] = [];
    if (this.phase === 'finished') return out;
    if (this.phase === 'countdown') {
      this.countdown -= dt;
      if (this.countdown <= 0) {
        this.phase = 'go';
        this.time = 0;
      }
      return out;
    }
    this.time += dt;
    this.ghost.update(dt, x, z, heading);
    if (dist({ x, z }, this.nextPoint) <= CHECKPOINT_RADIUS) {
      const index = this.next;
      this.next++;
      if (this.next >= this.def.points.length) {
        this.phase = 'finished';
        this.ghost.update(GHOST_STEP, x, z, heading);
        out.push({ type: 'finish', time: this.time });
      } else out.push({ type: 'checkpoint', index, total: this.def.points.length - 1 });
    }
    return out;
  }
}

// ---------------------------------------------------------------------------------------------
// Saved results
// ---------------------------------------------------------------------------------------------

export interface RaceRecord {
  time: number;
  medal: Medal;
  ghost: number[];
}

export interface RaceBookSave {
  version: 1;
  records: Record<string, RaceRecord>;
}

export interface FinishResult {
  newBest: boolean;
  medal: Medal;
  reward: number;
  previousBest: number | null;
}

/** Best times, medals and ghosts per race. */
export class RaceBook {
  private readonly records = new Map<string, RaceRecord>();

  best(id: string): RaceRecord | undefined {
    return this.records.get(id);
  }

  medalOf(id: string): Medal {
    return this.records.get(id)?.medal ?? 0;
  }

  totalMedals(): number {
    let n = 0;
    for (const r of this.records.values()) n += r.medal;
    return n;
  }

  /** Records a finished run; keeps the faster time (and its ghost) and pays new medal tiers. */
  finish(def: RaceDef, time: number, ghost: number[]): FinishResult {
    const prev = this.records.get(def.id);
    const medal = medalFor(def, time);
    const bestMedal = Math.max(prev?.medal ?? 0, medal) as Medal;
    const reward = medalReward((prev?.medal ?? 0) as Medal, medal);
    const newBest = !prev || time < prev.time;
    if (newBest) this.records.set(def.id, { time, medal: bestMedal, ghost });
    else if (prev && bestMedal !== prev.medal) prev.medal = bestMedal;
    return { newBest, medal, reward, previousBest: prev?.time ?? null };
  }

  toJSON(): RaceBookSave {
    const records: Record<string, RaceRecord> = {};
    for (const [id, r] of this.records) records[id] = { ...r, ghost: [...r.ghost] };
    return { version: 1, records };
  }

  static fromJSON(raw: unknown): RaceBook {
    const b = new RaceBook();
    if (typeof raw !== 'object' || raw === null) return b;
    const r = raw as Record<string, unknown>;
    if (r['version'] !== 1 || typeof r['records'] !== 'object' || !r['records']) return b;
    for (const [id, v] of Object.entries(r['records'] as Record<string, unknown>)) {
      const def = raceById(id);
      if (!def || typeof v !== 'object' || v === null) continue;
      const o = v as Record<string, unknown>;
      if (!isNum(o['time']) || o['time'] <= 0) continue;
      const medal = clamp(Math.round(isNum(o['medal']) ? o['medal'] : 0), 0, 3) as Medal;
      const ghost = Array.isArray(o['ghost'])
        ? (o['ghost'] as unknown[]).filter(isNum).slice(0, 7200)
        : [];
      b.records.set(id, { time: o['time'], medal, ghost });
    }
    return b;
  }
}
