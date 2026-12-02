import { describe, expect, it } from 'vitest';
import { LANDMARKS } from '../../world/landmarkIds';
import { CODEX_CARDS, CARD_BY_ID } from './cards';
import { LANDMARK_TEXT_IDS } from './landmarkCards';
import { Codex } from './Codex';
import { CARD_KINDS } from './cardTypes';
import type { KV } from '../storage';

const mem = (): KV & { data: Record<string, string> } => {
  const data: Record<string, string> = {};
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
};
const hasBengali = (s: string): boolean => /[ঀ-৿]/.test(s);
const sentences = (s: string): number =>
  s
    .split(/[.।]/)
    .map((x) => x.trim())
    .filter(Boolean).length;

describe('codex data', () => {
  it('has a card for every landmark id with hand-written text', () => {
    expect(LANDMARKS.length).toBeGreaterThanOrEqual(45);
    for (const l of LANDMARKS) {
      const c = CARD_BY_ID[l.id];
      expect(c?.kind).toBe('landmark');
      expect(c?.bengali).toBe(l.bengali);
      expect(c?.english).toBe(l.english);
      expect(LANDMARK_TEXT_IDS).toContain(l.id);
    }
  });
  it('has unique ids, valid kinds and bilingual text of 2-4 sentences', () => {
    expect(new Set(CODEX_CARDS.map((c) => c.id)).size).toBe(CODEX_CARDS.length);
    for (const c of CODEX_CARDS) {
      expect(CARD_KINDS).toContain(c.kind);
      expect(hasBengali(c.bengali)).toBe(true);
      expect(hasBengali(c.summary.bn)).toBe(true);
      expect(c.english.length).toBeGreaterThan(2);
      expect(sentences(c.summary.en)).toBeGreaterThanOrEqual(1);
      expect(sentences(c.summary.en)).toBeLessThanOrEqual(4);
      if (c.kind !== 'food') expect(sentences(c.summary.en)).toBeGreaterThanOrEqual(2);
      if (c.kind !== 'food') expect(sentences(c.summary.bn)).toBeGreaterThanOrEqual(2);
      expect(sentences(c.summary.bn)).toBeLessThanOrEqual(4);
    }
  });
  it('covers every kind and the required topics', () => {
    for (const k of CARD_KINDS) expect(CODEX_CARDS.some((c) => c.kind === k)).toBe(true);
    for (const id of [
      'tram',
      'yellow-taxi',
      'hand-rickshaw',
      'adda',
      'college-street',
      'boi-mela',
      'tagore',
      'nazrul',
      'satyajit-ray',
      'vivekananda',
      'mother-teresa',
      'durga-puja',
      'metro-station',
      'rosogolla',
    ]) {
      expect(CARD_BY_ID[id]).toBeDefined();
    }
    expect(CARD_BY_ID['metro-station']?.summary.en).toContain('1984');
    expect(CODEX_CARDS.length).toBeGreaterThanOrEqual(90);
  });
});

describe('Codex', () => {
  it('unlocks once, ignores unknown ids and reports progress', () => {
    const seen: string[] = [];
    const cx = new Codex({ storage: mem(), onUnlock: (c) => seen.push(c.id) });
    expect(cx.unlock('howrah-bridge')).toBe(true);
    expect(cx.unlock('howrah-bridge')).toBe(false);
    expect(cx.unlock('ghost')).toBe(false);
    expect(seen).toEqual(['howrah-bridge']);
    expect(cx.unlocked().map((c) => c.id)).toEqual(['howrah-bridge']);
    const p = cx.progress();
    expect(p.unlocked).toBe(1);
    expect(p.total).toBe(CODEX_CARDS.length);
    expect(p.byKind.landmark).toEqual({ unlocked: 1, total: LANDMARKS.length });
    expect(cx.unlocked('food')).toEqual([]);
  });
  it('persists and validates', () => {
    const st = mem();
    new Codex({ storage: st }).unlock('tram');
    expect(new Codex({ storage: st }).isUnlocked('tram')).toBe(true);
    st.setItem(
      'gta-kolkata:culture:codex',
      JSON.stringify({ version: 1, unlocked: ['tram', 'tram', 'ghost', 7] }),
    );
    expect(new Codex({ storage: st }).progress().unlocked).toBe(1);
    st.setItem('gta-kolkata:culture:codex', 'not json');
    expect(new Codex({ storage: st }).progress().unlocked).toBe(0);
    st.setItem('gta-kolkata:culture:codex', JSON.stringify({ version: 2, unlocked: ['tram'] }));
    expect(new Codex({ storage: st }).progress().unlocked).toBe(0);
  });
});
