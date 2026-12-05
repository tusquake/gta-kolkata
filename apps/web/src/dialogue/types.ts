// Types and typed loader for the dialogue data (dialogues.json).
import data from './dialogues.json';
import hindi from './dialoguesHi.json';
import { attachHindi, type HindiEntry } from './language';

export type DialogueCategory =
  | 'greeting'
  | 'taxi-haggling'
  | 'traffic-reaction'
  | 'shopkeeper'
  | 'mission'
  | 'festival'
  | 'police-chase'
  | 'rain'
  | 'pedestrian-chatter'
  | 'family'
  | 'character-chat'
  | 'adda'
  | 'food'
  | 'conductor'
  | 'market'
  | 'season'
  | 'landmark'
  | 'river'
  | 'proverb';

/** Trigger keys used in the data. Game code may pass any string; unknown keys yield no line. */
export type DialogueContext =
  | 'player-near-npc'
  | 'player-leaves-npc'
  | 'taxi-hail'
  | 'taxi-fare-offer'
  | 'ride-start'
  | 'ride-end'
  | 'ride-fast'
  | 'chaos-high'
  | 'traffic-jam'
  | 'horn-honked'
  | 'near-miss'
  | 'near-chai-stall'
  | 'near-sweet-shop'
  | 'near-phuchka-stall'
  | 'near-shop'
  | 'mission-start'
  | 'mission-complete'
  | 'mission-fail'
  | 'mission-hint'
  | 'durga-puja'
  | 'poila-boishakh'
  | 'kali-puja'
  | 'police-chase'
  | 'rain-start'
  | 'rain-heavy'
  | 'pedestrian-idle'
  | 'greet-morning'
  | 'greet-afternoon'
  | 'greet-evening'
  | 'greet-night'
  | 'chat-thakuma'
  | 'chat-pishi'
  | 'chat-taxi-dada'
  | 'chat-chawala-kaku'
  | 'chat-college-friend'
  | 'chat-idol-maker'
  | 'chat-bookseller'
  | 'festival-noboborsho'
  | 'festival-bijoya'
  | 'festival-sharodiya'
  | 'festival-eid'
  | 'festival-christmas'
  | 'festival-diwali'
  | 'festival-bhai-phonta'
  | 'festival-saraswati-puja'
  | 'festival-rabindra-jayanti'
  | 'festival-boi-mela'
  | 'adda'
  | 'call-phuchka'
  | 'call-jhalmuri'
  | 'call-mishti-doi'
  | 'call-kathi-roll'
  | 'call-ghugni'
  | 'call-chop-cutlet'
  | 'call-cha-bhar'
  | 'tram-conductor'
  | 'bus-conductor'
  | 'market-haggle'
  | 'season-shorot'
  | 'season-borsha'
  | 'season-sheet'
  | 'season-grishmo'
  | 'season-boshonto'
  | 'ferry-ride'
  | 'river-ghat'
  | 'proverb'
  | 'errand-offer'
  | 'errand-done'
  | 'errand-reminder'
  /** What you did lately: `gossip-race`, `gossip-arrested`, `gossip-helped`, `gossip-fought`, `gossip-mission`. */
  | `gossip-${string}`
  /** One per landmark id in world/landmarkIds.ts, e.g. `visit-howrah-bridge`. */
  | `visit-${string}`;

export interface DialogueLine {
  id: string;
  category: DialogueCategory;
  bengaliScript: string;
  romanised: string;
  /** Hindi (Devanagari) version, when one exists. Use lineText() to pick by language. */
  hindiScript?: string;
  /** Hindi in Latin letters. */
  hindiRomanised?: string;
  englishMeaning: string;
  context: DialogueContext;
  /** Optional character who says the line, e.g. 'thakuma', 'taxi-dada', 'tram-conductor'. */
  speaker?: string;
  /** True once a native Bengali speaker has checked the line. All lines start as false. */
  reviewed: boolean;
}

/** Returns all bundled dialogue lines (with Hindi versions attached). */
export function loadDialogues(): DialogueLine[] {
  return attachHindi(data as DialogueLine[], hindi as Record<string, HindiEntry>);
}
