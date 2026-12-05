export type SeasonMode = 'auto' | 'shorot' | 'borsha' | 'sheet' | 'grishmo' | 'boshonto';

import { isConversationLanguage, type ConversationLanguage } from '../dialogue/language';

export interface Settings {
  language: 'bn' | 'en' | 'hi';
  /** Language characters converse in (subtitles and voice). */
  conversationLanguage: ConversationLanguage;
  bengaliNumerals: boolean;
  /** Subtitle and bubble text scale. */
  subtitleScale: number;
  /** Swaps red/green cues for blue/orange. */
  colorBlind: boolean;
  /** No pulsing/animated UI, calmer weather particles. */
  reducedMotion: boolean;
  calm: boolean;
  /** Short bilingual captions like [Horn] for important sounds near you. */
  soundCaptions: boolean;
  /** Run by default; Shift walks. */
  alwaysRun: boolean;
  volumes: { music: number; ambience: number; voice: number; effects: number };
  seasonMode: SeasonMode;
  /** 'auto' follows the calendar; otherwise a festival id from culture/calendar. */
  festivalMode: string;
}

export const DEFAULT_SETTINGS: Settings = {
  language: 'en',
  conversationLanguage: 'bn',
  bengaliNumerals: false,
  subtitleScale: 1,
  colorBlind: false,
  reducedMotion: false,
  calm: false,
  soundCaptions: false,
  alwaysRun: false,
  volumes: { music: 0.7, ambience: 0.7, voice: 0.9, effects: 0.9 },
  seasonMode: 'auto',
  festivalMode: 'auto',
};

const SEASONS: SeasonMode[] = ['auto', 'shorot', 'borsha', 'sheet', 'grishmo', 'boshonto'];
const KEY = 'gta-kolkata:settings';

const clamp = (v: unknown, lo: number, hi: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;

/** Defensive parse: anything missing or invalid falls back to the default value. */
export function validateSettings(raw: unknown, defaults: Settings = DEFAULT_SETTINGS): Settings {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const v = (o.volumes && typeof o.volumes === 'object' ? o.volumes : {}) as Record<
    string,
    unknown
  >;
  return {
    language:
      o.language === 'bn' || o.language === 'en' || o.language === 'hi'
        ? o.language
        : defaults.language,
    conversationLanguage: isConversationLanguage(o.conversationLanguage)
      ? o.conversationLanguage
      : defaults.conversationLanguage,
    bengaliNumerals:
      typeof o.bengaliNumerals === 'boolean' ? o.bengaliNumerals : defaults.bengaliNumerals,
    subtitleScale: clamp(o.subtitleScale, 0.8, 2, defaults.subtitleScale),
    colorBlind: typeof o.colorBlind === 'boolean' ? o.colorBlind : defaults.colorBlind,
    reducedMotion: typeof o.reducedMotion === 'boolean' ? o.reducedMotion : defaults.reducedMotion,
    calm: typeof o.calm === 'boolean' ? o.calm : defaults.calm,
    soundCaptions: typeof o.soundCaptions === 'boolean' ? o.soundCaptions : defaults.soundCaptions,
    alwaysRun: typeof o.alwaysRun === 'boolean' ? o.alwaysRun : defaults.alwaysRun,
    volumes: {
      music: clamp(v.music, 0, 1, defaults.volumes.music),
      ambience: clamp(v.ambience, 0, 1, defaults.volumes.ambience),
      voice: clamp(v.voice, 0, 1, defaults.volumes.voice),
      effects: clamp(v.effects, 0, 1, defaults.volumes.effects),
    },
    seasonMode: SEASONS.includes(o.seasonMode as SeasonMode)
      ? (o.seasonMode as SeasonMode)
      : defaults.seasonMode,
    festivalMode:
      typeof o.festivalMode === 'string' && o.festivalMode.length < 40
        ? o.festivalMode
        : defaults.festivalMode,
  };
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

function safeStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Persisted settings with change notification. */
export class SettingsStore {
  private value: Settings;
  private readonly listeners = new Set<(s: Settings) => void>();

  constructor(
    private readonly store: Store | null = safeStore(),
    prefersReducedMotion = false,
  ) {
    let raw: unknown = null;
    try {
      raw = JSON.parse(this.store?.getItem(KEY) ?? 'null');
    } catch {
      /* corrupt: use defaults */
    }
    this.value = validateSettings(raw, {
      ...DEFAULT_SETTINGS,
      reducedMotion: prefersReducedMotion,
    });
  }

  get(): Settings {
    return this.value;
  }

  update(patch: Partial<Settings>): Settings {
    this.value = validateSettings({
      ...this.value,
      ...patch,
      volumes: { ...this.value.volumes, ...patch.volumes },
    });
    try {
      this.store?.setItem(KEY, JSON.stringify(this.value));
    } catch {
      /* ignore */
    }
    this.listeners.forEach((l) => l(this.value));
    return this.value;
  }

  onChange(cb: (s: Settings) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }
}
