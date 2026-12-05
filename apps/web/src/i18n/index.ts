// Tiny i18n layer: t(key, params), a bn/en toggle persisted in localStorage, Bengali numerals.
// Missing keys fall back to English, then to the key itself.
import { bn } from './bn';
import { en, type TranslationKey } from './en';
import { hi } from './hi';
import { LOADING_TIPS, type LoadingTip } from './loadingTips';
import { getMissionName, registerMissionName, type MissionName } from './missionNames';
import { formatNumber, formatRupees, toBengaliNumerals } from './numerals';

export type Language = 'bn' | 'en' | 'hi';
export type { TranslationKey };
export { LOADING_TIPS, registerMissionName, formatNumber, formatRupees, toBengaliNumerals };
export type { LoadingTip, MissionName };
export { fromBengaliNumerals } from './numerals';

export type Params = Record<string, string | number>;
export type Dictionary = Record<string, string>;

export interface I18nStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface I18nOptions {
  storage?: I18nStorage | null;
  dictionaries?: Partial<Record<Language, Dictionary>>;
  defaultLanguage?: Language;
}

export const LANGUAGE_KEY = 'gk.language';
export const NUMERALS_KEY = 'gk.bnNumerals';

function browserStorage(): I18nStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export class I18n {
  private lang: Language;
  private numerals: boolean;
  private readonly storage: I18nStorage | null;
  private readonly dicts: Record<Language, Dictionary>;
  private readonly listeners = new Set<(lang: Language) => void>();

  constructor(opts: I18nOptions = {}) {
    this.storage = opts.storage === undefined ? browserStorage() : opts.storage;
    this.dicts = {
      en: opts.dictionaries?.en ?? en,
      bn: opts.dictionaries?.bn ?? bn,
      hi: opts.dictionaries?.hi ?? hi,
    };
    this.lang = opts.defaultLanguage ?? 'en';
    this.numerals = false;
    const saved = this.read(LANGUAGE_KEY);
    if (saved === 'bn' || saved === 'en' || saved === 'hi') this.lang = saved;
    this.numerals = this.read(NUMERALS_KEY) === '1';
  }

  get language(): Language {
    return this.lang;
  }

  setLanguage(lang: Language): void {
    if (lang !== 'bn' && lang !== 'en' && lang !== 'hi') return;
    const changed = lang !== this.lang;
    this.lang = lang;
    this.write(LANGUAGE_KEY, lang);
    if (changed) for (const cb of this.listeners) cb(lang);
  }

  toggleLanguage(): Language {
    this.setLanguage(this.lang === 'bn' ? 'en' : 'bn');
    return this.lang;
  }

  /** Subscribe to language changes. Returns an unsubscribe function. */
  onLanguageChange(cb: (lang: Language) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  get bengaliNumerals(): boolean {
    return this.numerals;
  }

  setBengaliNumerals(on: boolean): void {
    this.numerals = on;
    this.write(NUMERALS_KEY, on ? '1' : '0');
  }

  /** True if the key exists in the current language (without English fallback). */
  has(key: string): boolean {
    return this.dicts[this.lang][key] !== undefined;
  }

  /** Translate a key; {name} placeholders are filled from params. */
  t(key: TranslationKey | (string & {}), params?: Params): string {
    const raw = this.dicts[this.lang][key] ?? this.dicts.en[key] ?? key;
    return this.finish(fill(raw, params));
  }

  /** Bilingual label: "বাংলা / English". Falls back to one side if a translation is missing. */
  bi(key: TranslationKey | (string & {}), params?: Params): string {
    const b = this.dicts.bn[key];
    const e = this.dicts.en[key] ?? key;
    const text = b === undefined || b === e ? e : `${b} / ${e}`;
    return fill(text, params);
  }

  /** Number in the active numeral style (Bengali digits only when language is bn and mode is on). */
  num(value: number): string {
    return formatNumber(value, this.useBn());
  }

  /** Rupees in the active numeral style. */
  rupees(value: number): string {
    return formatRupees(value, this.useBn());
  }

  /** Mission name for the current language. Bengali mode returns the Bengali name. */
  missionName(id: string): string {
    const m = getMissionName(id);
    if (!m) return id;
    return this.lang === 'bn' ? m.bengali : m.english;
  }

  /** Title plus subtitle: Bengali title with the English name beneath, or English alone. */
  missionTitle(id: string): { title: string; subtitle: string } {
    const m = getMissionName(id);
    if (!m) return { title: id, subtitle: '' };
    return this.lang === 'bn'
      ? { title: m.bengali, subtitle: m.english }
      : { title: m.english, subtitle: '' };
  }

  /** A loading tip in the current language; index wraps around. */
  loadingTip(index: number): string {
    const n = LOADING_TIPS.length;
    const tip = LOADING_TIPS[((Math.trunc(index) % n) + n) % n] as LoadingTip;
    return this.finish(this.lang === 'bn' ? tip.bengali : tip.english);
  }

  private useBn(): boolean {
    return this.lang === 'bn' && this.numerals;
  }

  private finish(s: string): string {
    return this.useBn() ? toBengaliNumerals(s) : s;
  }

  private read(key: string): string | null {
    try {
      return this.storage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  private write(key: string, value: string): void {
    try {
      this.storage?.setItem(key, value);
    } catch {
      /* storage blocked */
    }
  }
}

function fill(template: string, params?: Params): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (m, name: string) =>
    name in params ? String(params[name]) : m,
  );
}

/** Shared instance used by the game. */
export const i18n = new I18n();

export const t = (key: TranslationKey | (string & {}), params?: Params): string =>
  i18n.t(key, params);
export const bi = (key: TranslationKey | (string & {}), params?: Params): string =>
  i18n.bi(key, params);
export const getLanguage = (): Language => i18n.language;
export const setLanguage = (lang: Language): void => i18n.setLanguage(lang);
export const toggleLanguage = (): Language => i18n.toggleLanguage();
export const onLanguageChange = (cb: (lang: Language) => void): (() => void) =>
  i18n.onLanguageChange(cb);
export const setBengaliNumerals = (on: boolean): void => i18n.setBengaliNumerals(on);
export const missionName = (id: string): string => i18n.missionName(id);
export const missionTitle = (id: string): { title: string; subtitle: string } =>
  i18n.missionTitle(id);
export const loadingTip = (index: number): string => i18n.loadingTip(index);
export const rupees = (value: number): string => i18n.rupees(value);
export const num = (value: number): string => i18n.num(value);
