import { FOODS } from '../food/foods';
import { LANDMARK_CARDS } from './landmarkCards';
import { OTHER_CARDS } from './otherCards';
import type { CodexCard } from './cardTypes';

/** Food cards are generated from the food catalogue so descriptions have a single source. */
export const FOOD_CARDS: CodexCard[] = FOODS.map((f) => ({
  id: f.id,
  kind: 'food' as const,
  bengali: f.bengali,
  english: f.english,
  summary: f.description,
  tags: [f.category, ...(f.seasons === 'all' ? [] : f.seasons)],
}));

export const CODEX_CARDS: CodexCard[] = [...LANDMARK_CARDS, ...OTHER_CARDS, ...FOOD_CARDS];
export const CARD_BY_ID: Record<string, CodexCard> = Object.fromEntries(
  CODEX_CARDS.map((c) => [c.id, c]),
);
