/**
 * Wanted level (0-5 stars) derived from "heat": every crime adds heat, heat decays once the police
 * have lost sight of you for a while. Pure logic: time is passed in, nothing reads a clock.
 * Places of worship stay calm: pass `sacred = true` to `crime()` and it is ignored.
 */
export type Crime =
  | 'assault' // punching/kicking a civilian
  | 'knockdown' // flattening a civilian
  | 'hit-police'
  | 'carjack' // taking a vehicle with someone in it
  | 'vehicle-hit' // running a pedestrian over (cartoon bump)
  | 'red-light'
  | 'crash'
  | 'vandalism';

export const CRIME_HEAT: Record<Crime, number> = {
  assault: 6,
  knockdown: 10,
  'hit-police': 28,
  carjack: 32,
  'vehicle-hit': 14,
  'red-light': 3,
  crash: 5,
  vandalism: 4,
};

/** Heat needed for 1..5 stars. */
export const STAR_HEAT = [12, 32, 62, 100, 150] as const;
export const MAX_STARS = 5;
/** Running this many red lights within RED_LIGHT_WINDOW seconds counts as "repeated". */
export const RED_LIGHT_REPEAT = 3;
export const RED_LIGHT_WINDOW = 90;
/** Seconds out of police sight before heat starts to fall. */
export const LOST_SIGHT_SECONDS = 10;
/** Heat lost per second once out of sight long enough. */
export const DECAY_PER_SECOND = 3;

export function starsForHeat(heat: number): number {
  let s = 0;
  for (const t of STAR_HEAT) if (heat >= t) s++;
  return s;
}

/** Maps the game's chaos reasons (game.ts onChaos) to crimes. Unknown reasons are not crimes. */
export function crimeFromChaosReason(reason: string): Crime | null {
  switch (reason) {
    case 'pedestrian':
      return 'vehicle-hit';
    case 'crash':
      return 'crash';
    case 'red light':
      return 'red-light';
    case 'borrowed a car':
      return 'carjack';
    default:
      return null;
  }
}

/** How many police cars / foot officers a star level brings (1-2 stars: warn + a patrol, 3+: more). */
export function policeUnits(stars: number): { cars: number; foot: number } {
  const s = Math.max(0, Math.min(MAX_STARS, Math.floor(stars)));
  return { cars: [0, 1, 2, 3, 3, 4][s]!, foot: [0, 1, 1, 2, 2, 3][s]! };
}

export interface WantedEvents {
  onChange?: (stars: number, previous: number) => void;
}

export class WantedLevel {
  heat = 0;
  /** Seconds since a police unit last saw the player. */
  private unseen = 0;
  private reds: number[] = [];
  private clock = 0;
  private lastStars = 0;

  constructor(private readonly events: WantedEvents = {}) {}

  get stars(): number {
    return starsForHeat(this.heat);
  }

  /** Records a crime. Returns the star change (0 when nothing changed). */
  crime(kind: Crime, opts: { sacred?: boolean; scale?: number } = {}): number {
    if (opts.sacred) return 0;
    let heat = CRIME_HEAT[kind] * (opts.scale ?? 1);
    if (kind === 'red-light') {
      this.reds = this.reds.filter((t) => this.clock - t < RED_LIGHT_WINDOW);
      this.reds.push(this.clock);
      // One red light is a shrug; the third in a short spell is a case.
      if (this.reds.length >= RED_LIGHT_REPEAT) heat = 14;
      else heat = 1;
    }
    this.unseen = 0;
    return this.addHeat(heat);
  }

  private addHeat(h: number): number {
    const before = this.stars;
    this.heat = Math.min(STAR_HEAT[MAX_STARS - 1]! + 20, Math.max(0, this.heat + h));
    return this.notify(before);
  }

  /** Cheat / mission hook: jump straight to n stars (0 clears). */
  setStars(n: number): void {
    const before = this.stars;
    const s = Math.max(0, Math.min(MAX_STARS, Math.floor(n)));
    this.heat = s === 0 ? 0 : STAR_HEAT[s - 1]!;
    this.unseen = 0;
    this.notify(before);
  }

  clear(): void {
    this.setStars(0);
    this.reds = [];
  }

  /** `seen`: a police unit currently has the player in view (close enough to spot them). */
  update(dt: number, seen: boolean): void {
    if (!(dt > 0)) return;
    this.clock += dt;
    if (this.heat <= 0) return;
    if (seen) {
      this.unseen = 0;
      return;
    }
    this.unseen += dt;
    if (this.unseen > LOST_SIGHT_SECONDS) {
      const before = this.stars;
      this.heat = Math.max(0, this.heat - DECAY_PER_SECOND * dt);
      this.notify(before);
    }
  }

  /** 0..1: how far into the "lose them" countdown (for HUD flashing). */
  get lostProgress(): number {
    return Math.min(1, this.unseen / LOST_SIGHT_SECONDS);
  }

  private notify(before: number): number {
    const now = this.stars;
    if (now !== this.lastStars) {
      const prev = this.lastStars;
      this.lastStars = now;
      this.events.onChange?.(now, prev);
    }
    return now - before;
  }
}
