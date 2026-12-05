/**
 * Guided goals: a short first-hour tutorial that walks the player through the game's loops
 * (move, run, map, vehicles, talking, food, pandals, missions), then the Pandal Parikrama
 * collection challenge. Pure logic: the game feeds in a `GuideState` snapshot and draws the card.
 */
import { PANDAL_SITES } from '../world/pandalSites';

export type TargetKind = 'none' | 'vehicle' | 'npc' | 'stall' | 'pandal' | 'mission' | 'tracked';

export interface GuideState {
  /** Metres walked or run on foot. */
  walked: number;
  ranOnFoot: boolean;
  openedMap: boolean;
  enteredVehicle: boolean;
  /** Metres driven. */
  drove: number;
  talked: boolean;
  ate: boolean;
  pandalsVisited: number;
  missionsStarted: number;
}

export interface GuideStep {
  id: string;
  bengali: string;
  english: string;
  /** Short control hint, e.g. "F". */
  key?: string;
  target: TargetKind;
  reward: number;
  done: (s: GuideState) => boolean;
}

export const PANDAL_COUNT = PANDAL_SITES.length;

export const GUIDE_STEPS: readonly GuideStep[] = [
  {
    id: 'walk',
    bengali: 'হাঁটো — চারপাশ ঘুরে দেখো',
    english: 'Walk around and look about',
    key: 'WASD',
    target: 'none',
    reward: 100,
    done: (s) => s.walked >= 12,
  },
  {
    id: 'run',
    bengali: 'দৌড়োও',
    english: 'Hold Shift (or tap Z) to run',
    key: 'Shift / Z',
    target: 'none',
    reward: 100,
    done: (s) => s.ranOnFoot,
  },
  {
    id: 'map',
    bengali: 'শহরের মানচিত্র খোলো',
    english: 'Open the city map',
    key: 'I',
    target: 'none',
    reward: 100,
    done: (s) => s.openedMap,
  },
  {
    id: 'vehicle',
    bengali: 'একটা গাড়ি খুঁজে উঠে পড়ো',
    english: 'Walk up to a vehicle and get in',
    key: 'F',
    target: 'vehicle',
    reward: 200,
    done: (s) => s.enteredVehicle,
  },
  {
    id: 'drive',
    bengali: 'গাড়ি চালাও — ২০০ মিটার',
    english: 'Drive 200 m (keep left!)',
    key: 'WASD',
    target: 'none',
    reward: 300,
    done: (s) => s.drove >= 200,
  },
  {
    id: 'talk',
    bengali: 'কারও সঙ্গে কথা বলো',
    english: 'Walk up to a person and talk',
    key: 'X',
    target: 'npc',
    reward: 200,
    done: (s) => s.talked,
  },
  {
    id: 'eat',
    bengali: 'স্টল থেকে কিছু খাও',
    english: 'Eat something at a street stall',
    key: 'Q',
    target: 'stall',
    reward: 200,
    done: (s) => s.ate,
  },
  {
    id: 'pandal',
    bengali: 'একটা দুর্গা পুজোর প্যান্ডেলে ঢোকো',
    english: 'Walk inside a Durga Puja pandal',
    target: 'pandal',
    reward: 400,
    done: (s) => s.pandalsVisited >= 1,
  },
  {
    id: 'mission',
    bengali: 'মিশন শুরু করো — হলুদ ◆ এ গিয়ে E চাপো',
    english: 'Start a mission: stand on a yellow ◆ and press E',
    key: 'E',
    target: 'mission',
    reward: 500,
    done: (s) => s.missionsStarted >= 1,
  },
  {
    id: 'parikrama',
    bengali: `প্যান্ডেল পরিক্রমা — সব ${PANDAL_COUNT}টি দেখো`,
    english: `Pandal Parikrama: visit all ${PANDAL_COUNT} pandals`,
    target: 'pandal',
    reward: 5000,
    done: (s) => s.pandalsVisited >= PANDAL_COUNT,
  },
];

export interface GuideStore {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

const KEY = 'gta-kolkata:guide';

/** Tracks which steps are complete (persisted) and which one to show now. */
export class Guide {
  private readonly completed = new Set<string>();
  private _skipped = false;
  /** Called once when a step completes. */
  onComplete: ((step: GuideStep) => void) | null = null;

  constructor(private readonly store: GuideStore | null = null) {
    try {
      const raw = JSON.parse(store?.getItem(KEY) ?? 'null') as {
        done?: unknown;
        skipped?: unknown;
      } | null;
      if (raw && Array.isArray(raw.done))
        for (const id of raw.done) if (typeof id === 'string') this.completed.add(id);
      this._skipped = raw?.skipped === true;
    } catch {
      /* corrupt or unavailable storage: start fresh */
    }
  }

  get hidden(): boolean {
    return this._skipped;
  }

  setHidden(h: boolean): void {
    this._skipped = h;
    this.save();
  }

  isDone(id: string): boolean {
    return this.completed.has(id);
  }

  get progress(): { done: number; total: number } {
    return { done: this.completed.size, total: GUIDE_STEPS.length };
  }

  /** Completes any steps the state satisfies, then returns the one to show (null when all done). */
  update(state: GuideState): GuideStep | null {
    for (const step of GUIDE_STEPS) {
      if (this.completed.has(step.id)) continue;
      if (step.done(state)) {
        this.completed.add(step.id);
        this.save();
        this.onComplete?.(step);
      }
    }
    return GUIDE_STEPS.find((s) => !this.completed.has(s.id)) ?? null;
  }

  /** Skip the current step without the reward (for example no vehicle nearby). */
  skip(step: GuideStep): void {
    this.completed.add(step.id);
    this.save();
  }

  reset(): void {
    this.completed.clear();
    this._skipped = false;
    this.save();
  }

  private save(): void {
    try {
      this.store?.setItem(
        KEY,
        JSON.stringify({ done: [...this.completed], skipped: this._skipped }),
      );
    } catch {
      /* ignore */
    }
  }
}

/** Radians clockwise from "straight ahead" on screen to the target (camera yaw as in the game). */
export function bearingOnScreen(
  from: { x: number; z: number },
  to: { x: number; z: number },
  yaw: number,
): number {
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  return Math.atan2(-dx * fz + dz * fx, dx * fx + dz * fz);
}

const PERSIST = 'gta-kolkata:pandals';

/** Which neighbourhood pandals the player has walked into. */
export class PandalTracker {
  private readonly visited = new Set<string>();

  constructor(private readonly store: GuideStore | null = null) {
    try {
      const raw = JSON.parse(store?.getItem(PERSIST) ?? '[]') as unknown;
      if (Array.isArray(raw))
        for (const id of raw)
          if (typeof id === 'string' && PANDAL_SITES.some((p) => p.id === id)) this.visited.add(id);
    } catch {
      /* start fresh */
    }
  }

  get count(): number {
    return this.visited.size;
  }

  has(id: string): boolean {
    return this.visited.has(id);
  }

  /** Marks a pandal visited when the player is inside its hall. Returns the newly visited site. */
  check(x: number, z: number): (typeof PANDAL_SITES)[number] | null {
    for (const p of PANDAL_SITES) {
      if (this.visited.has(p.id)) continue;
      // The hall is 12 x 6 m around the site centre: within 6.5 m means inside it.
      if (Math.hypot(x - p.x, z - p.z) < 6.5) {
        this.visited.add(p.id);
        try {
          this.store?.setItem(PERSIST, JSON.stringify([...this.visited]));
        } catch {
          /* ignore */
        }
        return p;
      }
    }
    return null;
  }

  unvisited(): (typeof PANDAL_SITES)[number][] {
    return PANDAL_SITES.filter((p) => !this.visited.has(p.id));
  }
}
