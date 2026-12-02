import type { Bilingual } from '../types';

export type CardKind = 'landmark' | 'food' | 'festival' | 'transport' | 'adda' | 'culture';
export const CARD_KINDS: CardKind[] = [
  'landmark',
  'food',
  'festival',
  'transport',
  'adda',
  'culture',
];

export interface CodexCard {
  id: string;
  kind: CardKind;
  bengali: string;
  english: string;
  summary: Bilingual;
  tags: string[];
}
