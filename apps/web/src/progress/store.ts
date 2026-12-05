/** Safe localStorage helpers for the progression modules (keys all start with `gta-kolkata:`). */
export type KV = Pick<Storage, 'getItem' | 'setItem'>;

export const KEY_PREFIX = 'gta-kolkata:';

export function defaultKV(): KV | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function loadJson(kv: KV | null, key: string): unknown {
  if (!kv) return null;
  try {
    const raw = kv.getItem(key);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

export function saveJson(kv: KV | null, key: string, value: unknown): void {
  if (!kv) return;
  try {
    kv.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode or quota: progress just will not persist */
  }
}

export const isRec = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export const num = (v: unknown, fallback = 0, max = 1e12): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, v)) : fallback;

export interface Bi {
  bn: string;
  en: string;
}
