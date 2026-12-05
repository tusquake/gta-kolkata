import type { Look } from '../characters/characterModel';
import type { MissionDef } from '../missions/runner';
import { plazaOf, type Pos } from '../missions/sites';

/**
 * The two protagonists of "Raater Shohor" (Night City). The player alternates between them from
 * mission to mission. Pure data and logic here; the game applies the look and teleports.
 */
export type ProtagonistId = 'rudra' | 'mithu';

export interface Protagonist {
  id: ProtagonistId;
  bengali: string;
  romanised: string;
  english: string;
  role: string;
  /** Outfit as passed to CharacterModel.applyLook. */
  look: Partial<Look>;
  /** Where this character rests between missions. */
  home: Pos;
  /** Badge colour (CSS). */
  colour: string;
}

export const PROTAGONISTS: readonly Protagonist[] = [
  {
    id: 'rudra',
    bengali: 'রুদ্র',
    romanised: 'Rudra',
    english: 'Rudra, the Howrah taxi driver',
    role: 'Street-smart taxi driver from Howrah',
    look: {
      style: 'shirt',
      top: 0xd9a441,
      bottom: 0x2b2b33,
      skin: 0x9c6540,
      accent: 0xe8e2d0,
      hair: 'short',
      hairColor: 0x15110e,
      female: false,
      beard: true,
      height: 1.04,
      build: 1.08,
      accessory: 'none',
    },
    home: plazaOf('howrah-station', 22, 10),
    colour: '#f7c600',
  },
  {
    id: 'mithu',
    bengali: 'মিঠু',
    romanised: 'Mithu',
    english: 'Mithu, the fixer',
    role: 'Ex-college-fest organiser turned fixer',
    look: {
      style: 'kurta',
      top: 0x2f8f9d,
      bottom: 0x3a4660,
      skin: 0xc99568,
      accent: 0xcf6a87,
      hair: 'long',
      hairColor: 0x15110e,
      female: true,
      beard: false,
      height: 0.97,
      build: 0.95,
      accessory: 'bag',
    },
    home: plazaOf('coffee-house', -22, 10),
    colour: '#4fc3d0',
  },
];

export const protagonistById = (id: string | null | undefined): Protagonist | null =>
  PROTAGONISTS.find((p) => p.id === id) ?? null;

/** The other protagonist. */
export const otherProtagonist = (id: ProtagonistId): ProtagonistId =>
  id === 'rudra' ? 'mithu' : 'rudra';

export interface SwitchResult {
  ok: boolean;
  /** Why the switch was refused. */
  reason?: string;
  /** Where to teleport the player (the new character's home), when the switch happened. */
  teleportTo?: Pos;
  /** Look to apply. */
  protagonist?: Protagonist;
}

/** Who the player currently is. `null` means the original returning-native player. */
export class ProtagonistState {
  private current: ProtagonistId | null = null;

  get active(): ProtagonistId | null {
    return this.current;
  }

  get info(): Protagonist | null {
    return protagonistById(this.current);
  }

  /** Free switching is only allowed between missions. */
  canSwitch(missionActive: boolean): boolean {
    return !missionActive;
  }

  /**
   * Manual switch (from the Mission Log): swaps the character and moves to their home spot, but
   * only between missions.
   */
  switchTo(id: ProtagonistId, missionActive: boolean): SwitchResult {
    const p = protagonistById(id);
    if (!p) return { ok: false, reason: 'Unknown character' };
    if (!this.canSwitch(missionActive))
      return { ok: false, reason: 'Finish or leave the current mission first' };
    if (this.current === id) return { ok: false, reason: `You are already ${p.romanised}` };
    this.current = id;
    return { ok: true, teleportTo: p.home, protagonist: p };
  }

  /**
   * A mission is starting: take on its protagonist (no teleport; you are already at the start).
   * Returns the character to dress as, or `undefined` when nothing changes. Missions that name no
   * protagonist leave the current outfit alone.
   */
  syncToMission(def: Pick<MissionDef, 'protagonist'>): Protagonist | undefined {
    const want = def.protagonist as ProtagonistId | undefined;
    if (!want || want === this.current) return undefined;
    const p = protagonistById(want);
    if (!p) return undefined;
    this.current = want;
    return p;
  }

  /** Back to the original player. */
  reset(): void {
    this.current = null;
  }
}
