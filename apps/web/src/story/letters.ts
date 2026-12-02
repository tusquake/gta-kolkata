// Thakuma's Chithi: loving letters from Grandma, unlocked as the story advances.
// Letter text lives in letterData.ts; this file is the state machine.
import { LETTERS, STORY_CHAPTER_IDS, type Letter, type StoryChapterId } from './lettersData';

export { LETTERS, STORY_CHAPTER_IDS };
export type { Letter, StoryChapterId };

export interface LetterStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface LettersOptions {
  storage?: LetterStorage | null;
  storageKey?: string;
  now?: () => number;
}

interface State {
  at: number;
  read: boolean;
}

export const LETTERS_KEY = 'gk.letters.v1';

function browserStorage(): LetterStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export class Letters {
  /** Called when a letter unlocks for the first time. */
  onUnlock: ((letter: Letter) => void) | null = null;

  private readonly state = new Map<string, State>();
  private readonly storage: LetterStorage | null;
  private readonly key: string;
  private readonly now: () => number;

  constructor(opts: LettersOptions = {}) {
    this.storage = opts.storage === undefined ? browserStorage() : opts.storage;
    this.key = opts.storageKey ?? LETTERS_KEY;
    this.now = opts.now ?? (() => Date.now());
    this.load();
  }

  all(): readonly Letter[] {
    return LETTERS;
  }

  get(chapterId: string): Letter | null {
    return LETTERS.find((l) => l.chapterId === chapterId) ?? null;
  }

  /** Unlock the letter for a story chapter. Returns the letter if newly unlocked, else null. */
  unlock(chapterId: string): Letter | null {
    const letter = this.get(chapterId);
    if (!letter || this.state.has(chapterId)) return null;
    this.state.set(chapterId, { at: this.now(), read: false });
    this.persist();
    this.onUnlock?.(letter);
    return letter;
  }

  isUnlocked(chapterId: string): boolean {
    return this.state.has(chapterId);
  }

  isRead(chapterId: string): boolean {
    return this.state.get(chapterId)?.read === true;
  }

  /** Mark an unlocked letter as read. Returns false if it is not unlocked. */
  markRead(chapterId: string): boolean {
    const s = this.state.get(chapterId);
    if (!s) return false;
    if (!s.read) {
      s.read = true;
      this.persist();
    }
    return true;
  }

  /** Unlocked letters in story order. */
  unlocked(): Letter[] {
    return LETTERS.filter((l) => this.state.has(l.chapterId));
  }

  get unreadCount(): number {
    let n = 0;
    for (const s of this.state.values()) if (!s.read) n++;
    return n;
  }

  reset(): void {
    this.state.clear();
    this.persist();
  }

  private persist(): void {
    if (!this.storage) return;
    try {
      const items: Record<string, State> = {};
      for (const [id, s] of this.state) items[id] = s;
      this.storage.setItem(this.key, JSON.stringify({ v: 1, items }));
    } catch {
      /* storage blocked: keep going in memory */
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
        if (!this.get(id) || typeof v !== 'object' || v === null) continue;
        const { at, read } = v as Record<string, unknown>;
        if (typeof at !== 'number' || !Number.isFinite(at)) continue;
        this.state.set(id, { at, read: read === true });
      }
    } catch {
      /* corrupt data: start fresh */
    }
  }
}
