/** "Busted" detection: police close for ARREST_SECONDS while you have stars. Pure logic. */
export const ARREST_SECONDS = 2;
/** Reach of an officer on foot / a police car (metres). */
export const FOOT_REACH = 2.2;
export const CAR_REACH = 6.5;
/** You can't be arrested while moving faster than this (m/s): outrun or outdrive them. */
export const MAX_ARREST_SPEED = 9;

export interface ArrestInput {
  stars: number;
  /** Distance to the nearest officer on foot (Infinity if none) and the nearest police car. */
  footDist: number;
  carDist: number;
  playerSpeed: number;
  /** God mode / already respawning. */
  immune?: boolean;
}

export class ArrestMeter {
  held = 0;

  /** True if any unit has you within reach and you are slow enough to be grabbed. */
  static caught(i: ArrestInput): boolean {
    if (i.immune || i.stars <= 0 || i.playerSpeed > MAX_ARREST_SPEED) return false;
    return i.footDist <= FOOT_REACH || i.carDist <= CAR_REACH;
  }

  /** Advances the meter; returns true on the frame you get busted. */
  update(dt: number, i: ArrestInput): boolean {
    if (ArrestMeter.caught(i)) this.held += dt;
    else this.held = Math.max(0, this.held - dt * 1.5);
    if (this.held >= ARREST_SECONDS) {
      this.held = 0;
      return true;
    }
    return false;
  }

  get progress(): number {
    return Math.min(1, this.held / ARREST_SECONDS);
  }

  reset(): void {
    this.held = 0;
  }
}
