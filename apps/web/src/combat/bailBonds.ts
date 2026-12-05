import { plazaOf, type Pos } from '../missions/sites';

/**
 * Bail bondsman (pure pricing). A marked storefront where you pay to clear wanted stars. Each
 * star costs BAIL_PER_STAR; a good reputation in the neighbourhood earns up to 30% off and a bad
 * one adds up to 20%. If you cannot afford every star you clear as many as you can.
 */
export const BAIL_PER_STAR = 180;
export const BAIL_MAX_DISCOUNT = 0.3;
export const BAIL_MAX_SURCHARGE = 0.2;

/** The storefront (a plaza edge near the old courts). */
export const BAIL_SHOP: Pos & { bengali: string; english: string } = {
  ...plazaOf('writers-building', -26, 12),
  bengali: 'জামিনের দোকান',
  english: 'Zamin Bail Bonds',
};

/** Price multiplier for a reputation value (-100..100). */
export function bailFactor(rep: number): number {
  const r = Math.max(-100, Math.min(100, rep)) / 100;
  return r >= 0 ? 1 - r * BAIL_MAX_DISCOUNT : 1 + -r * BAIL_MAX_SURCHARGE;
}

/** Price of one star right now. */
export function pricePerStar(rep: number): number {
  return Math.max(1, Math.round(BAIL_PER_STAR * bailFactor(rep)));
}

export interface BailQuote {
  /** Stars you have. */
  stars: number;
  /** Stars that would be cleared with the money you have. */
  clears: number;
  perStar: number;
  cost: number;
  /** Stars that remain afterwards. */
  remaining: number;
}

export function bailQuote(stars: number, money: number, rep: number): BailQuote {
  const have = Math.max(0, Math.min(5, Math.floor(stars)));
  const perStar = pricePerStar(rep);
  const clears = Math.min(have, Math.floor(Math.max(0, money) / perStar));
  return { stars: have, clears, perStar, cost: clears * perStar, remaining: have - clears };
}
