// "Kothar Khata" (Book of Words): remembers every Bengali line the player has heard.
import type { DialogueLine } from '../dialogue/types';

export interface PhraseStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface PhraseEntry {
  id: string;
  bengali: string;
  /** Romanised pronunciation. */
  romanised: string;
  english: string;
  context: string;
  speaker?: string;
  /** Epoch ms of the first time the player heard the line. */
  firstHeard: number;
  count: number;
  learned: boolean;
}

export interface PhraseBookOptions {
  storage?: PhraseStorage | null;
  storageKey?: string;
  now?: () => number;
  /** Hearing a line this many times marks it learned automatically (0 disables). Default 3. */
  autoLearnAfter?: number;
}

interface Saved {
  first: number;
  count: number;
  learned: boolean;
}

export const PHRASEBOOK_KEY = 'gk.phrasebook.v1';

function browserStorage(): PhraseStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export class PhraseBook {
  /** Called the first time a line is heard. */
  onNew: ((entry: PhraseEntry) => void) | null = null;

  private readonly byId = new Map<string, DialogueLine>();
  private readonly saved = new Map<string, Saved>();
  private readonly storage: PhraseStorage | null;
  private readonly key: string;
  private readonly now: () => number;
  private readonly autoLearn: number;

  constructor(lines: DialogueLine[], opts: PhraseBookOptions = {}) {
    for (const l of lines) this.byId.set(l.id, l);
    this.storage = opts.storage === undefined ? browserStorage() : opts.storage;
    this.key = opts.storageKey ?? PHRASEBOOK_KEY;
    this.now = opts.now ?? (() => Date.now());
    this.autoLearn = opts.autoLearnAfter ?? 3;
    this.load();
  }

  /** Total phrases that exist in the dialogue data. */
  get total(): number {
    return this.byId.size;
  }

  /** Phrases heard at least once. */
  get size(): number {
    return this.saved.size;
  }

  get learnedCount(): number {
    let n = 0;
    for (const s of this.saved.values()) if (s.learned) n++;
    return n;
  }

  /** Record that the player heard a dialogue line. Returns true if it was new. */
  hear(id: string): boolean {
    if (!this.byId.has(id)) return false;
    const existing = this.saved.get(id);
    if (existing) {
      existing.count++;
      if (this.autoLearn > 0 && existing.count >= this.autoLearn) existing.learned = true;
      this.persist();
      return false;
    }
    this.saved.set(id, {
      first: this.now(),
      count: 1,
      learned: this.autoLearn === 1,
    });
    this.persist();
    const entry = this.get(id);
    if (entry) this.onNew?.(entry);
    return true;
  }

  /** Mark a heard phrase as learned (or not). Returns false for phrases never heard. */
  markLearned(id: string, learned = true): boolean {
    const s = this.saved.get(id);
    if (!s) return false;
    s.learned = learned;
    this.persist();
    return true;
  }

  has(id: string): boolean {
    return this.saved.has(id);
  }

  get(id: string): PhraseEntry | null {
    const s = this.saved.get(id);
    const l = this.byId.get(id);
    if (!s || !l) return null;
    return {
      id,
      bengali: l.bengaliScript,
      romanised: l.romanised,
      english: l.englishMeaning,
      context: l.context,
      speaker: l.speaker,
      firstHeard: s.first,
      count: s.count,
      learned: s.learned,
    };
  }

  /** All heard phrases, most recently discovered first. */
  entries(): PhraseEntry[] {
    const out: PhraseEntry[] = [];
    for (const id of this.saved.keys()) {
      const e = this.get(id);
      if (e) out.push(e);
    }
    return out.sort((a, b) => b.firstHeard - a.firstHeard);
  }

  /** Case-insensitive search over Bengali, romanised and English text. */
  search(query: string): PhraseEntry[] {
    const q = query.trim().toLowerCase();
    const all = this.entries();
    if (!q) return all;
    return all.filter((e) => `${e.bengali} ${e.romanised} ${e.english}`.toLowerCase().includes(q));
  }

  reset(): void {
    this.saved.clear();
    this.persist();
  }

  private persist(): void {
    if (!this.storage) return;
    try {
      const items: Record<string, Saved> = {};
      for (const [id, s] of this.saved) items[id] = s;
      this.storage.setItem(this.key, JSON.stringify({ v: 1, items }));
    } catch {
      /* storage full or blocked: keep going in memory */
    }
  }

  private load(): void {
    if (!this.storage) return;
    try {
      const raw = this.storage.getItem(this.key);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed !== 'object' || parsed === null) return;
      const items = (parsed as { items?: unknown }).items;
      if (typeof items !== 'object' || items === null) return;
      for (const [id, v] of Object.entries(items as Record<string, unknown>)) {
        if (!this.byId.has(id) || typeof v !== 'object' || v === null) continue;
        const { first, count, learned } = v as Record<string, unknown>;
        if (typeof first !== 'number' || !Number.isFinite(first)) continue;
        if (typeof count !== 'number' || !Number.isInteger(count) || count < 1) continue;
        this.saved.set(id, { first, count, learned: learned === true });
      }
    } catch {
      /* corrupt data: start fresh */
    }
  }
}
