import { describe, expect, it } from 'vitest';
import { bn } from './bn';
import { en } from './en';
import { hi } from './hi';
import { I18n, LOADING_TIPS, type I18nStorage } from './index';
import { formatNumber, formatRupees, fromBengaliNumerals, toBengaliNumerals } from './numerals';

function mem(init: Record<string, string> = {}): I18nStorage & { data: Map<string, string> } {
  const data = new Map(Object.entries(init));
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

describe('dictionaries', () => {
  it('bn has exactly the keys of en, all non-empty', () => {
    expect(Object.keys(bn).sort()).toEqual(Object.keys(en).sort());
    for (const [k, v] of Object.entries(bn)) {
      expect(v.trim(), k).not.toBe('');
      expect(v, k).toMatch(/[ঀ-৿]|^[\d{}A-Za-z\s/:+₹?.-]+$/);
    }
  });

  it('keeps the same placeholders in both languages', () => {
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    for (const k of Object.keys(en) as (keyof typeof en)[]) expect(ph(bn[k]), k).toBe(ph(en[k]));
  });

  it('has at least 20 loading tips with Bengali text', () => {
    expect(LOADING_TIPS.length).toBeGreaterThanOrEqual(20);
    for (const tip of LOADING_TIPS) {
      expect(tip.bengali).toMatch(/[ঀ-৿]/);
      expect(tip.english.trim()).not.toBe('');
    }
  });
});

describe('I18n', () => {
  it('translates, fills params and falls back to English then the key', () => {
    const i = new I18n({
      storage: null,
      dictionaries: { en: { a: 'A {x}', only: 'Only English' }, bn: { a: 'ক {x}' } },
    });
    expect(i.t('a', { x: 3 })).toBe('A 3');
    i.setLanguage('bn');
    expect(i.t('a', { x: 3 })).toBe('ক 3');
    expect(i.t('only')).toBe('Only English');
    expect(i.t('missing.key')).toBe('missing.key');
    expect(i.t('a')).toBe('ক {x}');
  });

  it('builds bilingual labels', () => {
    const i = new I18n({ storage: null });
    expect(i.bi('menu.save')).toBe('সেভ / Save');
    expect(i.bi('nope')).toBe('nope');
    const j = new I18n({ storage: null, dictionaries: { en: { x: 'Only' }, bn: {} } });
    expect(j.bi('x')).toBe('Only');
  });

  it('persists language and numerals and notifies listeners', () => {
    const s = mem();
    const i = new I18n({ storage: s });
    const seen: string[] = [];
    const off = i.onLanguageChange((l) => seen.push(l));
    expect(i.language).toBe('en');
    expect(i.toggleLanguage()).toBe('bn');
    i.setBengaliNumerals(true);
    off();
    i.toggleLanguage();
    expect(seen).toEqual(['bn']);
    const j = new I18n({ storage: mem({ 'gk.language': 'bn', 'gk.bnNumerals': '1' }) });
    expect(j.language).toBe('bn');
    expect(j.bengaliNumerals).toBe(true);
    expect(new I18n({ storage: mem({ 'gk.language': 'fr' }) }).language).toBe('en');
  });

  it('survives throwing storage', () => {
    const bad: I18nStorage = {
      getItem: () => {
        throw new Error('x');
      },
      setItem: () => {
        throw new Error('x');
      },
    };
    const i = new I18n({ storage: bad });
    i.setLanguage('bn');
    expect(i.language).toBe('bn');
  });

  it('converts digits only in Bengali mode with numerals on', () => {
    const i = new I18n({ storage: null });
    i.setLanguage('bn');
    expect(i.t('hud.speed', { kmh: 42 })).toBe('42 কিমি/ঘণ্টা');
    i.setBengaliNumerals(true);
    expect(i.t('hud.speed', { kmh: 42 })).toBe('৪২ কিমি/ঘণ্টা');
    expect(i.rupees(1234567)).toBe('₹ ১২,৩৪,৫৬৭');
    i.setLanguage('en');
    expect(i.rupees(1234)).toBe('₹ 1,234');
  });

  it('looks up mission names with English subtitles', () => {
    const i = new I18n({ storage: null });
    for (const id of [
      'taxi-delivery',
      'howrah-race',
      'landmark-collect',
      'runaway-auto',
      'durga-puja-night',
    ])
      expect(i.missionName(id)).not.toBe(id);
    expect(i.missionName('taxi-delivery')).toBe('Taxi Run');
    i.setLanguage('bn');
    expect(i.missionTitle('taxi-delivery')).toEqual({
      title: 'ট্যাক্সি যাত্রা',
      subtitle: 'Taxi Run',
    });
    expect(i.missionName('unknown-mission')).toBe('unknown-mission');
  });

  it('wraps loading tip indexes', () => {
    const i = new I18n({ storage: null });
    expect(i.loadingTip(0)).toBe(i.loadingTip(LOADING_TIPS.length));
    expect(i.loadingTip(-1)).toBe(LOADING_TIPS[LOADING_TIPS.length - 1]?.english);
  });
});

describe('numerals', () => {
  it('converts digits both ways', () => {
    expect(toBengaliNumerals('123')).toBe('১২৩');
    expect(toBengaliNumerals(2026)).toBe('২০২৬');
    expect(toBengaliNumerals('a1b')).toBe('a১b');
    expect(fromBengaliNumerals('১২৩')).toBe('123');
  });

  it('formats with Indian grouping', () => {
    expect(formatNumber(999)).toBe('999');
    expect(formatNumber(1000)).toBe('1,000');
    expect(formatNumber(100000)).toBe('1,00,000');
    expect(formatNumber(-12345)).toBe('-12,345');
    expect(formatRupees(450, true)).toBe('₹ ৪৫০');
  });
});

describe('Hindi dictionary', () => {
  it('only uses keys that exist in en, with matching placeholders and Devanagari text', () => {
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    for (const [k, v] of Object.entries(hi)) {
      expect(k in en, k).toBe(true);
      expect(v.trim(), k).not.toBe('');
      expect(ph(v), k).toBe(ph((en as Record<string, string>)[k]!));
    }
    expect(Object.keys(hi).length).toBeGreaterThan(100);
  });
  it('switches to Hindi and falls back to English for missing keys', () => {
    const i = new I18n({
      storage: null,
      dictionaries: { en: { a: 'A', b: 'B' }, hi: { a: 'अ' } },
    });
    i.setLanguage('hi');
    expect(i.language).toBe('hi');
    expect(i.t('a')).toBe('अ');
    expect(i.t('b')).toBe('B');
  });
});
