/** Tiny safe wrapper around localStorage: never throws, validates on read. */
export type KV = Pick<Storage, 'getItem' | 'setItem'>;

export function defaultStorage(): KV | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function readJson(storage: KV | undefined, key: string): unknown {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

export function writeJson(storage: KV | undefined, key: string, value: unknown): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
export const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Keeps only string entries that are in `allowed` (deduplicated). */
export function knownStrings(v: unknown, allowed: ReadonlySet<string>): string[] {
  if (!Array.isArray(v)) return [];
  const out = new Set<string>();
  for (const s of v.slice(0, 1000)) if (typeof s === 'string' && allowed.has(s)) out.add(s);
  return [...out];
}

export const STORAGE_PREFIX = 'gta-kolkata:culture:';
