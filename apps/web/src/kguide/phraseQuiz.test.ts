import { describe, expect, it } from 'vitest';
import { QuizSession, generateQuiz, quizReward, type QuizItem } from './phraseQuiz';

const items: QuizItem[] = Array.from({ length: 12 }, (_, i) => ({
  id: `l${i}`,
  script: `স্ক্রিপ্ট ${i}`,
  romanised: `rom ${i}`,
  english: `meaning ${i}`,
}));

describe('generateQuiz', () => {
  it('makes five distinct questions with the answer among 4 options', () => {
    const q = generateQuiz(items.slice(0, 8), items, 7);
    expect(q).toHaveLength(5);
    expect(new Set(q.map((x) => x.id)).size).toBe(5);
    for (const x of q) {
      expect(x.options).toHaveLength(4);
      expect(new Set(x.options).size).toBe(4);
      const item = items.find((i) => i.id === x.id)!;
      expect(x.options[x.answer]).toBe(x.kind === 'meaning' ? item.english : item.script);
      expect(x.prompt).toBe(x.kind === 'meaning' ? item.script : item.english);
    }
  });
  it('is deterministic per seed and varies between seeds', () => {
    const a = generateQuiz(items, items, 1);
    expect(generateQuiz(items, items, 1)).toEqual(a);
    expect(generateQuiz(items, items, 2)).not.toEqual(a);
  });
  it('never repeats within a quiz across many seeds', () => {
    for (let s = 0; s < 60; s++) {
      const q = generateQuiz(items, items, s);
      expect(new Set(q.map((x) => x.id)).size).toBe(q.length);
    }
  });
  it('needs a few heard phrases and shortens for small phrasebooks', () => {
    expect(generateQuiz(items.slice(0, 2), items, 1)).toEqual([]);
    expect(generateQuiz(items.slice(0, 3), items, 1)).toHaveLength(3);
  });
  it('dedupes heard phrases and uses the pool for distractors', () => {
    const dup = [items[0]!, items[0]!, items[1]!, items[2]!];
    expect(generateQuiz(dup, items, 3)).toHaveLength(3);
  });
  it('copes with a pool that has duplicate texts', () => {
    const same: QuizItem[] = items.map((i, n) => ({ ...i, english: n % 2 ? 'x' : 'y' }));
    const q = generateQuiz(same.slice(0, 4), same, 5);
    for (const x of q) expect(new Set(x.options).size).toBe(x.options.length);
  });
});

describe('QuizSession', () => {
  it('scores, tracks streaks and finishes', () => {
    const qs = generateQuiz(items, items, 11);
    const s = new QuizSession(qs);
    expect(s.answer(qs[0]!.answer)?.correct).toBe(true);
    expect(s.answer(qs[1]!.answer)?.streak).toBe(2);
    expect(s.answer((qs[2]!.answer + 1) % 4)?.correct).toBe(false);
    expect(s.streak).toBe(0);
    expect(s.bestStreak).toBe(2);
    s.answer(qs[3]!.answer);
    s.answer(qs[4]!.answer);
    expect(s.done).toBe(true);
    expect(s.answer(0)).toBeNull();
    expect(s.correct).toBe(4);
  });
  it('rewards scale with score and perfect runs', () => {
    expect(quizReward(0, 5, 0)).toEqual({ rupees: 0, xp: 0 });
    const some = quizReward(3, 5, 1);
    const perfect = quizReward(5, 5, 5);
    expect(perfect.rupees).toBeGreaterThan(some.rupees);
    expect(perfect.xp).toBeGreaterThan(some.xp);
  });
});
