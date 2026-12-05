import { describe, expect, it } from 'vitest';
import hiTable from './dialoguesHi.json';
import { attachHindi, isConversationLanguage, lineText, type HindiEntry } from './language';
import { loadDialogues, type DialogueLine } from './types';
import { generateVariants } from './variants';

const base: DialogueLine = {
  id: 'x',
  category: 'greeting',
  bengaliScript: 'নমস্কার',
  romanised: 'Nomoshkar',
  englishMeaning: 'Greetings',
  context: 'player-near-npc',
  reviewed: false,
};

describe('lineText', () => {
  it('returns Bengali by default and Hindi when available', () => {
    const l = { ...base, hindiScript: 'नमस्कार', hindiRomanised: 'Namaskar' };
    expect(lineText(l, 'bn').script).toBe('নমস্কার');
    const hi = lineText(l, 'hi');
    expect(hi).toMatchObject({ script: 'नमस्कार', romanised: 'Namaskar', lang: 'hi' });
  });
  it('falls back to Bengali when the line has no Hindi', () => {
    expect(lineText(base, 'hi')).toMatchObject({ script: 'নমস্কার', lang: 'bn' });
  });
});

describe('attachHindi', () => {
  it('adds Hindi fields by id without mutating the input', () => {
    const out = attachHindi([base], { x: { hindiScript: 'क', romanised: 'ka' } });
    expect(out[0]!.hindiScript).toBe('क');
    expect(base).not.toHaveProperty('hindiScript');
    expect(attachHindi([base], {})[0]).toBe(base);
  });
});

describe('isConversationLanguage', () => {
  it('accepts only bn and hi', () => {
    expect(isConversationLanguage('hi')).toBe(true);
    expect(isConversationLanguage('en')).toBe(false);
  });
});

describe('Hindi dialogue data', () => {
  const table = hiTable as Record<string, HindiEntry>;
  it('covers every hand-written line with Devanagari and unreviewed status', () => {
    for (const l of loadDialogues()) {
      const h = table[l.id];
      expect(h, l.id).toBeDefined();
      expect(h!.hindiScript, l.id).toMatch(/[ऀ-ॿ]/);
      expect(h!.romanised.trim(), l.id).not.toBe('');
      expect(h!.reviewed, l.id).toBe(false);
      expect(l.hindiScript, l.id).toBe(h!.hindiScript);
    }
  });
  it('has no stray ids', () => {
    const ids = new Set(loadDialogues().map((l) => l.id));
    for (const k of Object.keys(table)) expect(ids.has(k), k).toBe(true);
  });
  it('gives every generated variant a Hindi version', () => {
    for (const l of generateVariants()) {
      expect(l.hindiScript, l.id).toMatch(/[ऀ-ॿ]/);
      expect(l.hindiRomanised?.trim(), l.id).toBeTruthy();
    }
  });
});
