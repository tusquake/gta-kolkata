/**
 * Brain of a street fighter (goon, provoked pedestrian or foot officer): pure state machine,
 * deterministic given dt and distances. The renderer (fighters.ts) moves the body.
 *
 * Goons and provoked people are weak: they chase, wind up a slow punch, then recover. Beaten,
 * they sit dazed ("down") and then run off. Officers are never beaten: they get stunned, shake it
 * off and come back (so you cannot "kill" the police; hitting them is a crime though).
 */
export type FighterKind = 'goon' | 'provoked' | 'cop';
export type FighterMode =
  | 'idle'
  | 'chase'
  | 'windup'
  | 'recover'
  | 'stunned'
  | 'down'
  | 'flee'
  | 'gone';

export interface FighterProfile {
  hp: number;
  speed: number;
  /** Distance at which it starts a punch (m). */
  reach: number;
  windup: number;
  cooldown: number;
  damage: number;
  /** Stun after a hit (s). */
  stun: number;
  /** Aggro radius for idle fighters (m). */
  aggro: number;
  /** Officers: recover instead of fleeing. */
  resilient: boolean;
}

export const FIGHTER_PROFILES: Record<FighterKind, FighterProfile> = {
  goon: {
    hp: 30,
    speed: 3.6,
    reach: 1.5,
    windup: 0.65,
    cooldown: 1.5,
    damage: 5,
    stun: 0.5,
    aggro: 14,
    resilient: false,
  },
  provoked: {
    hp: 20,
    speed: 3.9,
    reach: 1.4,
    windup: 0.65,
    cooldown: 1.7,
    damage: 4,
    stun: 0.55,
    aggro: 20,
    resilient: false,
  },
  cop: {
    hp: 60,
    speed: 5.0,
    reach: 1.7,
    windup: 0.6,
    cooldown: 2.2,
    damage: 3,
    stun: 0.9,
    aggro: 60,
    resilient: true,
  },
};

export const DOWN_SECONDS = 2.5;
export const FLEE_SECONDS = 6;
export const COP_STUN_SECONDS = 3;

export interface BrainStep {
  /** Desired movement relative to the player: toward, away or hold still. */
  move: 'toward' | 'away' | 'none';
  /** A punch lands this frame if the player is still in reach (renderer checks reach). */
  strike: boolean;
}

export class FighterBrain {
  mode: FighterMode = 'idle';
  hp: number;
  readonly profile: FighterProfile;
  private timer = 0;

  constructor(
    readonly kind: FighterKind,
    /** Provoked fighters and officers start already angry. */
    angry = kind !== 'goon',
  ) {
    this.profile = FIGHTER_PROFILES[kind];
    this.hp = this.profile.hp;
    if (angry) this.mode = 'chase';
  }

  /** 0..1 while winding up a punch (the renderer shows a warning so you can block or dodge). */
  get telegraph(): number {
    return this.mode === 'windup' ? Math.min(1, 1 - this.timer / this.profile.windup) : 0;
  }

  get defeated(): boolean {
    return this.mode === 'down' || this.mode === 'flee' || this.mode === 'gone';
  }

  get gone(): boolean {
    return this.mode === 'gone';
  }

  /** A blow lands. Returns true if this knocked the fighter out (non-officers). */
  hit(damage: number): boolean {
    if (this.defeated) return false;
    this.hp -= damage;
    if (this.hp <= 0) {
      if (this.profile.resilient) {
        this.mode = 'stunned';
        this.timer = COP_STUN_SECONDS;
        this.hp = this.profile.hp;
        return false;
      }
      this.mode = 'down';
      this.timer = DOWN_SECONDS;
      return true;
    }
    this.mode = 'stunned';
    this.timer = this.profile.stun;
    return false;
  }

  /** `dist`: metres to the player. `playerAlive`: false once the player is down. */
  update(dt: number, dist: number, playerAlive = true): BrainStep {
    const none: BrainStep = { move: 'none', strike: false };
    if (!playerAlive && !this.defeated && this.mode !== 'idle') {
      this.mode = 'idle';
    }
    switch (this.mode) {
      case 'idle':
        if (playerAlive && dist <= this.profile.aggro) this.mode = 'chase';
        return none;
      case 'chase':
        if (dist <= this.profile.reach) {
          this.mode = 'windup';
          this.timer = this.profile.windup;
          return none;
        }
        return { move: 'toward', strike: false };
      case 'windup':
        this.timer -= dt;
        if (this.timer <= 0) {
          this.mode = 'recover';
          this.timer = this.profile.cooldown;
          return { move: 'none', strike: true };
        }
        return none;
      case 'recover':
        this.timer -= dt;
        if (this.timer <= 0) this.mode = 'chase';
        return none;
      case 'stunned':
        this.timer -= dt;
        if (this.timer <= 0) this.mode = 'chase';
        return none;
      case 'down':
        this.timer -= dt;
        if (this.timer <= 0) {
          this.mode = 'flee';
          this.timer = FLEE_SECONDS;
        }
        return none;
      case 'flee':
        this.timer -= dt;
        if (this.timer <= 0) this.mode = 'gone';
        return { move: 'away', strike: false };
      default:
        return none;
    }
  }
}
