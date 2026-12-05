/**
 * CR06 NPC reactions to you (pure): which kind of greeting a pedestrian gives depends on what you
 * wear, how the neighbourhood sees you and how famous you are. The lines live in dialogues.json
 * under the `react-*` contexts; when none applies the normal `player-near-npc` greeting is used.
 */
import { toneOf } from './outfits';

export interface ReactionState {
  /** Id of the outfit being worn (see people/outfits.ts). */
  outfit: string;
  /** Standing in the neighbourhood, -100..100. */
  reputation: number;
  /** Missions completed (fame). */
  missions: number;
  /** Wanted stars 0..5. */
  wanted: number;
}

export type ReactionKind = 'nervous' | 'admiring' | 'formal' | 'sporty' | 'friendly';

/** Missions completed before strangers recognise you. */
export const FAMOUS_MISSIONS = 8;

/**
 * The strongest applicable kind: fear first (a wanted or notorious player), then admiration for
 * the famous or beloved, then comments on the clothes, then plain friendliness for a good name.
 */
export function reactionKind(s: ReactionState): ReactionKind | null {
  if (s.wanted >= 2 || s.reputation <= -40) return 'nervous';
  if (s.missions >= FAMOUS_MISSIONS || s.reputation >= 60) return 'admiring';
  const tone = toneOf(s.outfit);
  if (tone === 'formal' || tone === 'festive') return 'formal';
  if (tone === 'sporty') return 'sporty';
  if (s.reputation >= 15) return 'friendly';
  return null;
}

export const reactionContextOf = (k: ReactionKind): string => `react-${k}`;

/**
 * The dialogue context to use for a greeting, or null for the ordinary greeting. Fear always
 * shows; the rest turn up about half the time so the normal greetings still mix in.
 */
export function reactionContext(
  s: ReactionState,
  rng: () => number = Math.random,
  chance = 0.5,
): string | null {
  const k = reactionKind(s);
  if (!k) return null;
  if (k !== 'nervous' && rng() >= chance) return null;
  return reactionContextOf(k);
}
