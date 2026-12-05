import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, SettingsStore, validateSettings } from './settings';

const memory = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
};

describe('validateSettings', () => {
  it('returns defaults for garbage and clamps numbers', () => {
    expect(validateSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(validateSettings('x')).toEqual(DEFAULT_SETTINGS);
    const s = validateSettings({
      subtitleScale: 99,
      volumes: { music: -4, ambience: 'loud' },
      language: 'fr',
      seasonMode: 'monsoon',
    });
    expect(s.subtitleScale).toBe(2);
    expect(s.volumes.music).toBe(0);
    expect(s.volumes.ambience).toBe(DEFAULT_SETTINGS.volumes.ambience);
    expect(s.language).toBe('en');
    expect(s.seasonMode).toBe('auto');
  });
});

describe('SettingsStore', () => {
  it('persists changes, notifies listeners and survives corrupt storage', () => {
    const store = memory();
    const a = new SettingsStore(store);
    let seen = 0;
    a.onChange(() => seen++);
    a.update({
      language: 'bn',
      calm: true,
      volumes: { music: 0.2, ambience: 0.7, voice: 0.9, effects: 0.9 },
    });
    expect(seen).toBe(1);
    const b = new SettingsStore(store);
    expect(b.get().language).toBe('bn');
    expect(b.get().calm).toBe(true);
    expect(b.get().volumes.music).toBe(0.2);
    store.setItem('gta-kolkata:settings', '{bad');
    expect(new SettingsStore(store).get()).toEqual(DEFAULT_SETTINGS);
  });

  it('defaults reduced motion to the system preference', () => {
    expect(new SettingsStore(memory(), true).get().reducedMotion).toBe(true);
    expect(new SettingsStore(memory(), false).get().reducedMotion).toBe(false);
  });

  it('merges partial volume updates', () => {
    const s = new SettingsStore(memory());
    s.update({ volumes: { music: 0.1 } as never });
    expect(s.get().volumes.music).toBe(0.1);
    expect(s.get().volumes.effects).toBe(DEFAULT_SETTINGS.volumes.effects);
  });
});

describe('conversation language setting', () => {
  it('defaults to Bengali and rejects invalid values', () => {
    expect(DEFAULT_SETTINGS.conversationLanguage).toBe('bn');
    expect(validateSettings({ conversationLanguage: 'fr' }).conversationLanguage).toBe('bn');
    expect(validateSettings({ conversationLanguage: 'hi' }).conversationLanguage).toBe('hi');
  });
  it('accepts hi as UI language', () => {
    expect(validateSettings({ language: 'hi' }).language).toBe('hi');
  });
  it('persists across stores', () => {
    const m = memory();
    new SettingsStore(m).update({ conversationLanguage: 'hi', language: 'hi' });
    const s = new SettingsStore(m).get();
    expect(s.conversationLanguage).toBe('hi');
    expect(s.language).toBe('hi');
  });
});

describe('sound captions setting', () => {
  it('defaults to off and validates the type', () => {
    expect(DEFAULT_SETTINGS.soundCaptions).toBe(false);
    expect(validateSettings({}).soundCaptions).toBe(false);
    expect(validateSettings({ soundCaptions: true }).soundCaptions).toBe(true);
    expect(validateSettings({ soundCaptions: 'yes' }).soundCaptions).toBe(false);
  });
  it('persists across stores', () => {
    const m = memory();
    new SettingsStore(m).update({ soundCaptions: true });
    expect(new SettingsStore(m).get().soundCaptions).toBe(true);
  });
});
