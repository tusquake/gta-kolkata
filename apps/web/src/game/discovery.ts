import { discoverRadius, type LandmarkSite } from '../world/landmarkTypes';

const KEY = 'gta-kolkata:discovered';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

function safeStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/**
 * Tracks which landmarks the player has found (walking or driving close to them) and answers
 * "is the player at a sacred place?" so the game can keep things calm there.
 */
export class Discovery {
  private readonly found = new Set<string>();

  constructor(
    private readonly sites: LandmarkSite[],
    private readonly store: Store | null = safeStore(),
  ) {
    try {
      const raw = JSON.parse(this.store?.getItem(KEY) ?? '[]') as unknown;
      if (Array.isArray(raw)) {
        for (const id of raw) {
          if (typeof id === 'string' && sites.some((s) => s.id === id)) this.found.add(id);
        }
      }
    } catch {
      /* corrupt storage: start fresh */
    }
  }

  get count(): number {
    return this.found.size;
  }

  get total(): number {
    return this.sites.length;
  }

  has(id: string): boolean {
    return this.found.has(id);
  }

  ids(): string[] {
    return [...this.found];
  }

  /** Marks landmarks within reach of (x, z) as discovered; returns the newly found ones. */
  update(x: number, z: number): LandmarkSite[] {
    const fresh: LandmarkSite[] = [];
    for (const s of this.sites) {
      if (this.found.has(s.id)) continue;
      if (Math.hypot(x - s.x, z - s.z) <= discoverRadius(s)) {
        this.found.add(s.id);
        fresh.push(s);
      }
    }
    if (fresh.length) this.save();
    return fresh;
  }

  /** The nearest sacred site whose surroundings contain the point (footprint + 18 m), if any. */
  sacredAt(x: number, z: number): LandmarkSite | null {
    for (const s of this.sites) {
      if (!s.sacred) continue;
      if (Math.abs(x - s.x) < s.w / 2 + 18 && Math.abs(z - s.z) < s.d / 2 + 18) return s;
    }
    return null;
  }

  /** Replaces progress (used when loading a save). */
  restore(ids: string[]): void {
    this.found.clear();
    for (const id of ids) if (this.sites.some((s) => s.id === id)) this.found.add(id);
    this.save();
  }

  private save(): void {
    try {
      this.store?.setItem(KEY, JSON.stringify([...this.found]));
    } catch {
      /* private mode / quota: ignore */
    }
  }
}
