import { describe, expect, it } from 'vitest';
import type { DialogueLine } from '../dialogue/types';
import { PhraseBook, type PhraseStorage } from './phrasebook';

const line = (id: string, bn = 'ক', rom = id, en = id): DialogueLine => ({
  id,
  category: 'greeting',
  bengaliScript: bn,
  romanised: rom,
  englishMeaning: en,
  context: 'player-near-npc',
  reviewed: false,
});

function mem(initial?: string): PhraseStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set('gk.phrasebook.v1', initial);
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
  };
}

const lines = [line('a', 'আ', 'aa', 'Ay'), line('b', 'বি', 'bee', 'Bee')];

describe('PhraseBook', () => {
  it('records first-heard time and count', () => {
    let t = 1000;
    const book = new PhraseBook(lines, { storage: null, now: () => t });
    expect(book.hear('a')).toBe(true);
    t = 2000;
    expect(book.hear('a')).toBe(false);
    const e = book.get('a');
    expect(e).toMatchObject({
      bengali: 'আ',
      romanised: 'aa',
      english: 'Ay',
      firstHeard: 1000,
      count: 2,
    });
    expect(book.size).toBe(1);
    expect(book.total).toBe(2);
  });

  it('ignores unknown ids and fires onNew only once', () => {
    const book = new PhraseBook(lines, { storage: null });
    const seen: string[] = [];
    book.onNew = (e) => seen.push(e.id);
    expect(book.hear('nope')).toBe(false);
    book.hear('a');
    book.hear('a');
    book.hear('b');
    expect(seen).toEqual(['a', 'b']);
  });

  it('marks learned manually and automatically', () => {
    const book = new PhraseBook(lines, { storage: null, autoLearnAfter: 2 });
    expect(book.markLearned('a')).toBe(false);
    book.hear('a');
    expect(book.get('a')?.learned).toBe(false);
    book.hear('a');
    expect(book.get('a')?.learned).toBe(true);
    book.hear('b');
    expect(book.markLearned('b')).toBe(true);
    expect(book.learnedCount).toBe(2);
    book.markLearned('b', false);
    expect(book.learnedCount).toBe(1);
  });

  it('lists newest first and searches all three texts', () => {
    let t = 1;
    const book = new PhraseBook(lines, { storage: null, now: () => t++ });
    book.hear('a');
    book.hear('b');
    expect(book.entries().map((e) => e.id)).toEqual(['b', 'a']);
    expect(book.search('BEE').map((e) => e.id)).toEqual(['b']);
    expect(book.search('আ').map((e) => e.id)).toEqual(['a']);
    expect(book.search('').length).toBe(2);
  });

  it('persists and restores', () => {
    const s = mem();
    const one = new PhraseBook(lines, { storage: s, now: () => 5 });
    one.hear('a');
    one.markLearned('a');
    const two = new PhraseBook(lines, { storage: s });
    expect(two.get('a')).toMatchObject({ count: 1, learned: true, firstHeard: 5 });
  });

  it('survives corrupt or invalid stored data', () => {
    for (const bad of [
      'not json',
      '[]',
      '{"items":5}',
      '{"items":{"a":{"first":"x","count":1}}}',
      '{"items":{"ghost":{"first":1,"count":1}}}',
      '{"items":{"a":{"first":1,"count":0}}}',
    ]) {
      const book = new PhraseBook(lines, { storage: mem(bad) });
      expect(book.size).toBe(0);
    }
  });

  it('keeps working if storage throws', () => {
    const throwing: PhraseStorage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    const book = new PhraseBook(lines, { storage: throwing });
    expect(book.hear('a')).toBe(true);
  });
});
