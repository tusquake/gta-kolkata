import { describe, expect, it } from 'vitest';
import dialogues from '../dialogue/dialogues.json';
import hindi from '../dialogue/dialoguesHi.json';
import { FAMOUS_MISSIONS, reactionContext, reactionKind, type ReactionState } from './reactions';

const base: ReactionState = { outfit: 'everyday', reputation: 0, missions: 0, wanted: 0 };

describe('reactionKind', () => {
  it('is null for an unremarkable stranger', () => {
    expect(reactionKind(base)).toBeNull();
  });

  it('makes people nervous when you are wanted or notorious, even in a suit', () => {
    expect(reactionKind({ ...base, wanted: 2 })).toBe('nervous');
    expect(reactionKind({ ...base, reputation: -60, outfit: 'vintage-suit' })).toBe('nervous');
    expect(reactionKind({ ...base, wanted: 1 })).toBeNull();
  });

  it('admires the famous and the beloved', () => {
    expect(reactionKind({ ...base, missions: FAMOUS_MISSIONS })).toBe('admiring');
    expect(reactionKind({ ...base, reputation: 75 })).toBe('admiring');
    expect(reactionKind({ ...base, missions: FAMOUS_MISSIONS - 1 })).toBeNull();
  });

  it('comments on smart, festive and sporty clothes, then on a good name', () => {
    expect(reactionKind({ ...base, outfit: 'vintage-suit' })).toBe('formal');
    expect(reactionKind({ ...base, outfit: 'laal-paar' })).toBe('formal');
    expect(reactionKind({ ...base, outfit: 'tracksuit' })).toBe('sporty');
    expect(reactionKind({ ...base, reputation: 20 })).toBe('friendly');
    expect(reactionKind({ ...base, reputation: 20, outfit: 'nehru-jacket' })).toBe('formal');
  });
});

describe('reactionContext', () => {
  it('always returns fear but only sometimes the rest', () => {
    expect(reactionContext({ ...base, wanted: 3 }, () => 0.99)).toBe('react-nervous');
    expect(reactionContext({ ...base, outfit: 'tracksuit' }, () => 0.1)).toBe('react-sporty');
    expect(reactionContext({ ...base, outfit: 'tracksuit' }, () => 0.9)).toBeNull();
    expect(reactionContext(base, () => 0)).toBeNull();
  });

  it('every context has at least three bilingual lines with Hindi entries', () => {
    const lines = dialogues as { id: string; context: string }[];
    const table = hindi as Record<string, unknown>;
    for (const k of ['nervous', 'admiring', 'formal', 'sporty', 'friendly']) {
      const mine = lines.filter((l) => l.context === `react-${k}`);
      expect(mine.length, k).toBeGreaterThanOrEqual(3);
      for (const l of mine) expect(table[l.id], l.id).toBeDefined();
    }
  });
});
