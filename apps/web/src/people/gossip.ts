/**
 * P08 Gossip (pure): a short memory of what the player did lately, so people can mention it in
 * conversation. Deeds expire; the game feeds the log from events (missions, fights, arrests,
 * races, helping out) and asks it for a dialogue context such as `gossip-race`.
 */

export type DeedType = 'race' | 'arrested' | 'helped' | 'fought' | 'mission';

export const DEED_CONTEXT: Record<DeedType, string> = {
  race: 'gossip-race',
  arrested: 'gossip-arrested',
  helped: 'gossip-helped',
  fought: 'gossip-fought',
  mission: 'gossip-mission',
};

/** How long (seconds of play) people keep talking about each deed. */
export const DEED_LIFETIME: Record<DeedType, number> = {
  race: 600,
  arrested: 480,
  helped: 600,
  fought: 420,
  mission: 600,
};

export const MAX_DEEDS = 8;

export interface Deed {
  type: DeedType;
  at: number;
}

export class GossipLog {
  private deeds: Deed[] = [];
  private lastPicked: DeedType | null = null;

  /** Records a deed at time `now` (a repeat of the same type refreshes it). */
  record(type: DeedType, now: number): void {
    this.deeds = this.deeds.filter((d) => d.type !== type);
    this.deeds.push({ type, at: now });
    if (this.deeds.length > MAX_DEEDS) this.deeds.shift();
  }

  /** Deeds still being talked about, newest first. */
  recent(now: number): Deed[] {
    this.deeds = this.deeds.filter((d) => now - d.at < DEED_LIFETIME[d.type]);
    return [...this.deeds].sort((a, b) => b.at - a.at);
  }

  get size(): number {
    return this.deeds.length;
  }

  /**
   * A gossip dialogue context for something recent, or null when there is nothing to say.
   * Newer deeds are likelier and the same deed is not repeated back-to-back when there is a choice.
   */
  pick(now: number, rnd: number): string | null {
    const live = this.recent(now);
    if (!live.length) return null;
    const pool = live.length > 1 ? live.filter((d) => d.type !== this.lastPicked) : live;
    // Weights 1, 1/2, 1/3 ... by recency.
    const weights = pool.map((_, i) => 1 / (i + 1));
    let r = rnd * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < pool.length; i++) {
      r -= weights[i]!;
      if (r <= 0) {
        this.lastPicked = pool[i]!.type;
        return DEED_CONTEXT[pool[i]!.type];
      }
    }
    this.lastPicked = pool[0]!.type;
    return DEED_CONTEXT[pool[0]!.type];
  }

  clear(): void {
    this.deeds = [];
    this.lastPicked = null;
  }
}

/** Running totals the game already tracks; rises become deeds. */
export interface DeedCounters {
  missions: number;
  fights: number;
  raceMedals: number;
}

/** Turns changes in polled counters into gossip, ignoring the first reading (a loaded save). */
export class DeedWatcher {
  private prev: DeedCounters | null = null;

  observe(c: DeedCounters, now: number, log: GossipLog): void {
    const p = this.prev;
    this.prev = { ...c };
    if (!p) return;
    if (c.missions > p.missions) log.record('mission', now);
    if (c.fights > p.fights) log.record('fought', now);
    if (c.raceMedals > p.raceMedals) log.record('race', now);
  }

  reset(): void {
    this.prev = null;
  }
}
