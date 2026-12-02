// Framework-free dialogue picker with cooldowns. Time and randomness are injected for tests.
import type { DialogueLine } from './types';

export interface DialogueOptions {
  rng?: () => number;
  now?: () => number;
  perLineCooldownMs?: number;
  perCategoryCooldownMs?: number;
  globalGapMs?: number;
}

export class DialogueSystem {
  private readonly lines: DialogueLine[];
  private readonly rng: () => number;
  private readonly now: () => number;
  private readonly lineCd: number;
  private readonly categoryCd: number;
  private readonly globalGap: number;
  private lastLine = new Map<string, number>();
  private lastCategory = new Map<string, number>();
  private lastAny = -Infinity;

  constructor(lines: DialogueLine[], opts: DialogueOptions = {}) {
    this.lines = lines;
    this.rng = opts.rng ?? Math.random;
    this.now = opts.now ?? (() => performance.now());
    this.lineCd = opts.perLineCooldownMs ?? 45000;
    this.categoryCd = opts.perCategoryCooldownMs ?? 6000;
    this.globalGap = opts.globalGapMs ?? 1800;
  }

  /** Pick a line for a trigger context, or null if nothing is available right now. */
  pick(context: string, category?: string, speaker?: string): DialogueLine | null {
    return this.pickWhere(
      (l) =>
        l.context === context &&
        (category === undefined || l.category === category) &&
        (speaker === undefined || l.speaker === speaker),
    );
  }

  /** Pick a line whose context starts with a prefix, e.g. `pickFor('visit-')` or `'festival-'`. */
  pickFor(contextPrefix: string): DialogueLine | null {
    return this.pickWhere((l) => l.context.startsWith(contextPrefix));
  }

  private pickWhere(match: (l: DialogueLine) => boolean): DialogueLine | null {
    const t = this.now();
    if (t - this.lastAny < this.globalGap) return null;

    const ready = this.lines.filter((l) => {
      if (!match(l)) return false;
      if (t - (this.lastLine.get(l.id) ?? -Infinity) < this.lineCd) return false;
      return t - (this.lastCategory.get(l.category) ?? -Infinity) >= this.categoryCd;
    });
    if (ready.length === 0) return null;

    // Prefer least-recently-used: only lines sharing the oldest use time compete randomly.
    const used = (l: DialogueLine) => this.lastLine.get(l.id) ?? -Infinity;
    const oldest = Math.min(...ready.map(used));
    const pool = ready.filter((l) => used(l) === oldest);
    const chosen = pool[Math.min(pool.length - 1, Math.floor(this.rng() * pool.length))];
    if (!chosen) return null;

    this.lastLine.set(chosen.id, t);
    this.lastCategory.set(chosen.category, t);
    this.lastAny = t;
    return chosen;
  }

  /** Clear all cooldown history. */
  reset(): void {
    this.lastLine.clear();
    this.lastCategory.clear();
    this.lastAny = -Infinity;
  }
}
