import { KEY_PREFIX, defaultKV, isRec, loadJson, num, saveJson, type KV } from './store';

export const SKILLS_KEY = `${KEY_PREFIX}skills`;
export type SkillId = 'driving' | 'stamina' | 'strength';
export const SKILL_IDS: readonly SkillId[] = ['driving', 'stamina', 'strength'];
export const SKILL_MAX_LEVEL = 5;
/** Use points needed to reach levels 1..5. */
export const SKILL_THRESHOLDS = [0, 100, 300, 700, 1500] as const;

export const SKILL_NAMES: Record<
  SkillId,
  { bn: string; en: string; how: { bn: string; en: string } }
> = {
  driving: {
    bn: 'গাড়ি চালানো',
    en: 'Driving',
    how: { bn: 'গাড়ি চালিয়ে বাড়ে', en: 'Grows as you drive' },
  },
  stamina: {
    bn: 'দম',
    en: 'Stamina',
    how: { bn: 'দৌড়ে বাড়ে', en: 'Grows as you sprint' },
  },
  strength: {
    bn: 'গায়ের জোর',
    en: 'Strength',
    how: { bn: 'ঘুসি মেরে বাড়ে', en: 'Grows as you land punches' },
  },
};

export function skillLevel(points: number): number {
  let l = 1;
  for (let i = 1; i < SKILL_THRESHOLDS.length; i++) if (points >= SKILL_THRESHOLDS[i]!) l = i + 1;
  return l;
}

/** Skills that improve with use. Getters are read by other systems each frame. */
export class Skills {
  private readonly pts: Record<SkillId, number> = { driving: 0, stamina: 0, strength: 0 };
  private dirty = false;
  private onLevel: ((id: SkillId, level: number) => void) | null = null;

  constructor(private readonly kv: KV | null = defaultKV()) {
    const raw = loadJson(kv, SKILLS_KEY);
    if (isRec(raw)) for (const id of SKILL_IDS) this.pts[id] = num(raw[id], 0, 1e7);
  }

  onLevelUp(fn: (id: SkillId, level: number) => void): void {
    this.onLevel = fn;
  }

  points(id: SkillId): number {
    return this.pts[id];
  }
  level(id: SkillId): number {
    return skillLevel(this.pts[id]);
  }
  /** 0..1 towards the next level (1 at the cap). */
  fraction(id: SkillId): number {
    const l = this.level(id);
    if (l >= SKILL_MAX_LEVEL) return 1;
    const lo = SKILL_THRESHOLDS[l - 1]!;
    const hi = SKILL_THRESHOLDS[l]!;
    return Math.min(1, (this.pts[id] - lo) / (hi - lo));
  }

  /** Adds use points (distance driven / 20, seconds sprinted, punches landed x 5). */
  use(id: SkillId, amount: number): void {
    if (!(amount > 0) || !Number.isFinite(amount)) return;
    const before = this.level(id);
    this.pts[id] += amount;
    this.dirty = true;
    const after = this.level(id);
    if (after > before) {
      this.flush();
      this.onLevel?.(id, after);
    }
  }

  /** Steering assist for the driving model: 0 at level 1, 0.2 at level 5. */
  get drivingBonus(): number {
    return (this.level('driving') - 1) * 0.05;
  }
  /** Fraction of sprint stamina drain saved: 0 at level 1, 0.2 at level 5. */
  get staminaBonus(): number {
    return (this.level('stamina') - 1) * 0.05;
  }
  /** Extra punch damage as a fraction: 0 at level 1, 0.32 at level 5. */
  get strengthBonus(): number {
    return (this.level('strength') - 1) * 0.08;
  }

  flush(): void {
    if (!this.dirty) return;
    this.dirty = false;
    saveJson(this.kv, SKILLS_KEY, this.pts);
  }

  toJSON(): Record<SkillId, number> {
    return { ...this.pts };
  }

  restore(v: unknown): void {
    if (isRec(v)) for (const id of SKILL_IDS) this.pts[id] = num(v[id], 0, 1e7);
    this.dirty = true;
    this.flush();
  }
}
