/**
 * Save slots: three manual slots plus an autosave slot. The save data itself is written by
 * `SaveClient` under `gta-kolkata:<slot>` (slot1 is the pre-slots single save, kept as is); this
 * module adds a sidecar record per slot (name, play time, thumbnail) and the summaries the slot
 * picker shows.
 */
import { validateSave, type SaveData } from '../net/saveClient';

export const MANUAL_SLOTS = ['slot1', 'slot2', 'slot3'] as const;
export const AUTO_SLOT = 'auto';
export const ALL_SLOTS: readonly string[] = [...MANUAL_SLOTS, AUTO_SLOT];

const DATA_KEY = (slot: string) => `gta-kolkata:${slot}`;
const META_KEY = (slot: string) => `gta-kolkata:slotmeta:${slot}`;
/** Max accepted thumbnail data URL length (a 160x90 JPEG is a few KB). */
const MAX_THUMB = 60_000;

export interface SlotMeta {
  name: string;
  playSeconds: number;
  /** Small JPEG data URL, or ''. */
  thumb: string;
  /** Level when the game has a level system; undefined otherwise. */
  level?: number;
}

export interface SlotSummary {
  slot: string;
  auto: boolean;
  empty: boolean;
  name: string;
  savedAt: number;
  playSeconds: number;
  money: number;
  missionsDone: number;
  level?: number;
  thumb: string;
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export const isSlotId = (s: string): boolean => ALL_SLOTS.includes(s);

export function defaultSlotName(slot: string, lang: 'bn' | 'en' | 'hi' = 'en'): string {
  if (slot === AUTO_SLOT) return lang === 'bn' ? 'অটোসেভ' : lang === 'hi' ? 'ऑटोसेव' : 'Autosave';
  const n = slot.replace('slot', '');
  return lang === 'bn' ? `সেভ ${n}` : lang === 'hi' ? `सेव ${n}` : `Save ${n}`;
}

/** "1h 05m" / "12m" / "<1m". */
export function formatPlayTime(sec: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return m > 0 ? `${m}m` : '<1m';
}

export function validateMeta(raw: unknown): SlotMeta | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const name = typeof o.name === 'string' ? o.name.slice(0, 40) : '';
  const playSeconds =
    typeof o.playSeconds === 'number' && Number.isFinite(o.playSeconds) && o.playSeconds >= 0
      ? o.playSeconds
      : 0;
  const thumb =
    typeof o.thumb === 'string' && o.thumb.startsWith('data:image/') && o.thumb.length <= MAX_THUMB
      ? o.thumb
      : '';
  const level =
    typeof o.level === 'number' && Number.isFinite(o.level) && o.level >= 0
      ? Math.floor(o.level)
      : undefined;
  return { name, playSeconds, thumb, ...(level !== undefined ? { level } : {}) };
}

/** Builds the summary row for a slot from its (possibly missing) data and sidecar. */
export function summarize(
  slot: string,
  data: SaveData | null,
  meta: SlotMeta | null,
  lang: 'bn' | 'en' | 'hi' = 'en',
): SlotSummary {
  const auto = slot === AUTO_SLOT;
  if (!data)
    return {
      slot,
      auto,
      empty: true,
      name: defaultSlotName(slot, lang),
      savedAt: 0,
      playSeconds: 0,
      money: 0,
      missionsDone: 0,
      thumb: '',
    };
  return {
    slot,
    auto,
    empty: false,
    name: meta?.name || defaultSlotName(slot, lang),
    savedAt: data.savedAt,
    playSeconds: meta?.playSeconds ?? 0,
    money: data.money,
    missionsDone: data.missions.completed.length,
    ...(meta?.level !== undefined ? { level: meta.level } : {}),
    thumb: meta?.thumb ?? '',
  };
}

/** The most recently written non-empty slot (what "continue" should load), or null. */
export function latestSlot(list: readonly SlotSummary[]): string | null {
  let best: SlotSummary | null = null;
  for (const s of list) if (!s.empty && (!best || s.savedAt > best.savedAt)) best = s;
  return best?.slot ?? null;
}

export class SlotStore {
  constructor(private readonly storage: Store | null = defaultStore()) {}

  data(slot: string): SaveData | null {
    if (!isSlotId(slot)) return null;
    try {
      const t = this.storage?.getItem(DATA_KEY(slot));
      return t ? validateSave(JSON.parse(t)) : null;
    } catch {
      return null;
    }
  }

  meta(slot: string): SlotMeta | null {
    try {
      const t = this.storage?.getItem(META_KEY(slot));
      return t ? validateMeta(JSON.parse(t)) : null;
    } catch {
      return null;
    }
  }

  putMeta(slot: string, meta: SlotMeta): void {
    if (!isSlotId(slot)) return;
    try {
      this.storage?.setItem(META_KEY(slot), JSON.stringify(validateMeta(meta) ?? {}));
    } catch {
      // quota (thumbnail too big): retry without the picture
      try {
        this.storage?.setItem(META_KEY(slot), JSON.stringify({ ...meta, thumb: '' }));
      } catch {
        /* storage blocked */
      }
    }
  }

  /** Forgets the slot locally (the picker then shows it empty). */
  remove(slot: string): void {
    if (!isSlotId(slot)) return;
    try {
      this.storage?.removeItem(DATA_KEY(slot));
      this.storage?.removeItem(META_KEY(slot));
    } catch {
      /* ignore */
    }
  }

  summary(slot: string, lang: 'bn' | 'en' | 'hi' = 'en'): SlotSummary {
    return summarize(slot, this.data(slot), this.meta(slot), lang);
  }

  list(lang: 'bn' | 'en' | 'hi' = 'en'): SlotSummary[] {
    return ALL_SLOTS.map((s) => this.summary(s, lang));
  }
}
