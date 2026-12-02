import { describe, expect, it } from 'vitest';
import { LETTERS, Letters, STORY_CHAPTER_IDS, type LetterStorage } from './letters';

function mem(initial?: string): LetterStorage {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set('gk.letters.v1', initial);
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

describe('letter data', () => {
  it('has at least 14 letters, one per chapter id, with all texts', () => {
    expect(LETTERS.length).toBeGreaterThanOrEqual(14);
    expect(LETTERS.map((l) => l.chapterId)).toEqual([...STORY_CHAPTER_IDS]);
    for (const l of LETTERS) {
      for (const k of [
        'titleBengali',
        'titleRomanised',
        'titleEnglish',
        'bengali',
        'romanised',
        'english',
      ] as const)
        expect(l[k].trim()).not.toBe('');
      expect(l.bengali).toMatch(/[ঀ-৿]/);
      expect(l.romanised).toMatch(/^[\x20-\x7e]+$/);
      expect(l.reviewed).toBe(false);
    }
  });

  it('includes the required chapters', () => {
    for (const id of [
      'arrival',
      'mishti',
      'new-clothes',
      'invitations',
      'idol',
      'adda',
      'rooftop',
      'bijoya',
    ])
      expect(STORY_CHAPTER_IDS).toContain(id);
  });
});

describe('Letters', () => {
  it('unlocks once and fires onUnlock', () => {
    const letters = new Letters({ storage: null });
    const seen: string[] = [];
    letters.onUnlock = (l) => seen.push(l.chapterId);
    expect(letters.unlock('arrival')?.chapterId).toBe('arrival');
    expect(letters.unlock('arrival')).toBeNull();
    expect(letters.unlock('unknown')).toBeNull();
    expect(seen).toEqual(['arrival']);
    expect(letters.isUnlocked('arrival')).toBe(true);
    expect(letters.isUnlocked('mishti')).toBe(false);
  });

  it('tracks read state and unread count', () => {
    const letters = new Letters({ storage: null });
    letters.unlock('mishti');
    letters.unlock('arrival');
    expect(letters.unreadCount).toBe(2);
    expect(letters.markRead('arrival')).toBe(true);
    expect(letters.markRead('idol')).toBe(false);
    expect(letters.isRead('arrival')).toBe(true);
    expect(letters.unreadCount).toBe(1);
    expect(letters.unlocked().map((l) => l.chapterId)).toEqual(['arrival', 'mishti']);
  });

  it('persists and validates stored data', () => {
    const s = mem();
    const a = new Letters({ storage: s, now: () => 7 });
    a.unlock('idol');
    a.markRead('idol');
    const b = new Letters({ storage: s });
    expect(b.isUnlocked('idol') && b.isRead('idol')).toBe(true);
    for (const bad of [
      'oops',
      '{"items":{"ghost":{"at":1,"read":true}}}',
      '{"items":{"idol":{"at":"x"}}}',
    ])
      expect(new Letters({ storage: mem(bad) }).unlocked()).toEqual([]);
  });
});
