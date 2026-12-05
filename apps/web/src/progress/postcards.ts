import { KEY_PREFIX, defaultKV, isRec, loadJson, saveJson, type KV } from './store';
import { POSTCARD_POSITIONS, POSTCARD_REWARDS } from './postcardData';

export const POSTCARDS_KEY = `${KEY_PREFIX}postcards`;
export const PICKUP_RADIUS = 2.2;

export interface PostcardPickup {
  index: number;
  x: number;
  z: number;
  count: number;
  /** A milestone paid out by this pickup. */
  reward: { at: number; money: number; xp: number } | null;
}

/** Which of the hidden postcards the player holds, and which milestones were paid. */
export class Postcards {
  private readonly got = new Set<number>();
  private readonly paid = new Set<number>();

  constructor(
    private readonly kv: KV | null = defaultKV(),
    private readonly positions: readonly (readonly [number, number])[] = POSTCARD_POSITIONS,
  ) {
    const raw = loadJson(kv, POSTCARDS_KEY);
    if (isRec(raw)) {
      if (Array.isArray(raw.got))
        for (const i of raw.got)
          if (Number.isInteger(i) && i >= 0 && i < positions.length) this.got.add(i as number);
      if (Array.isArray(raw.paid))
        for (const a of raw.paid) if (typeof a === 'number') this.paid.add(a);
    }
  }

  get count(): number {
    return this.got.size;
  }
  get total(): number {
    return this.positions.length;
  }
  has(i: number): boolean {
    return this.got.has(i);
  }
  /** Indices still lying around. */
  remaining(): number[] {
    return this.positions.map((_, i) => i).filter((i) => !this.got.has(i));
  }

  /** Picks up the first postcard within reach of (x, z), if any. */
  update(x: number, z: number): PostcardPickup | null {
    for (let i = 0; i < this.positions.length; i++) {
      if (this.got.has(i)) continue;
      const [px, pz] = this.positions[i]!;
      if (Math.hypot(x - px, z - pz) > PICKUP_RADIUS) continue;
      this.got.add(i);
      const count = this.got.size;
      const reward = POSTCARD_REWARDS.find((r) => r.at === count && !this.paid.has(r.at)) ?? null;
      if (reward) this.paid.add(reward.at);
      this.save();
      return { index: i, x: px, z: pz, count, reward };
    }
    return null;
  }

  private save(): void {
    saveJson(this.kv, POSTCARDS_KEY, { got: [...this.got], paid: [...this.paid] });
  }

  toJSON(): { got: number[]; paid: number[] } {
    return { got: [...this.got], paid: [...this.paid] };
  }

  restore(raw: unknown): void {
    this.got.clear();
    this.paid.clear();
    if (isRec(raw)) {
      if (Array.isArray(raw.got))
        for (const i of raw.got)
          if (Number.isInteger(i) && i >= 0 && i < this.positions.length) this.got.add(i as number);
      if (Array.isArray(raw.paid))
        for (const a of raw.paid) if (typeof a === 'number') this.paid.add(a);
    }
    this.save();
  }
}
