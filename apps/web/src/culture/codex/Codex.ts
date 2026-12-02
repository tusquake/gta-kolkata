import { CARD_BY_ID, CODEX_CARDS } from './cards';
import { CARD_KINDS, type CardKind, type CodexCard } from './cardTypes';
import {
  STORAGE_PREFIX,
  defaultStorage,
  isObj,
  knownStrings,
  readJson,
  writeJson,
  type KV,
} from '../storage';

export const CODEX_STORAGE_KEY = `${STORAGE_PREFIX}codex`;

export interface CodexProgress {
  unlocked: number;
  total: number;
  byKind: Record<CardKind, { unlocked: number; total: number }>;
}

export interface CodexOptions {
  storage?: KV;
  /** Called when a card is newly unlocked. */
  onUnlock?: (card: CodexCard) => void;
}

/** Kolkata Kothakata: the collection of cultural cards the player unlocks by exploring. */
export class Codex {
  private readonly open = new Set<string>();
  private readonly storage: KV | undefined;
  private readonly onUnlock: ((c: CodexCard) => void) | undefined;

  constructor(opts: CodexOptions = {}) {
    this.storage = opts.storage ?? defaultStorage();
    this.onUnlock = opts.onUnlock;
    const raw = readJson(this.storage, CODEX_STORAGE_KEY);
    if (isObj(raw) && raw.version === 1) {
      for (const id of knownStrings(raw.unlocked, new Set(Object.keys(CARD_BY_ID))))
        this.open.add(id);
    }
  }

  /** All cards (locked and unlocked), optionally of one kind. */
  cards(kind?: CardKind): CodexCard[] {
    return kind ? CODEX_CARDS.filter((c) => c.kind === kind) : [...CODEX_CARDS];
  }

  card(id: string): CodexCard | undefined {
    return CARD_BY_ID[id];
  }

  isUnlocked(id: string): boolean {
    return this.open.has(id);
  }

  /** Unlocks a card by id. Returns true only when it was newly unlocked; unknown ids are ignored. */
  unlock(id: string): boolean {
    const card = CARD_BY_ID[id];
    if (!card || this.open.has(id)) return false;
    this.open.add(id);
    this.save();
    this.onUnlock?.(card);
    return true;
  }

  unlocked(kind?: CardKind): CodexCard[] {
    return this.cards(kind).filter((c) => this.open.has(c.id));
  }

  progress(): CodexProgress {
    const byKind = {} as CodexProgress['byKind'];
    for (const k of CARD_KINDS) {
      const all = this.cards(k);
      byKind[k] = { total: all.length, unlocked: all.filter((c) => this.open.has(c.id)).length };
    }
    return { unlocked: this.open.size, total: CODEX_CARDS.length, byKind };
  }

  save(): boolean {
    return writeJson(this.storage, CODEX_STORAGE_KEY, { version: 1, unlocked: [...this.open] });
  }
}
