/** Shared helpers for the activities and economy modules (phone, gigs, fuel, properties, races). */

/** A player-facing string in both languages. */
export interface Bi {
  bn: string;
  en: string;
}

export interface Pt {
  x: number;
  z: number;
}

export const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.z - b.z);
export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** localStorage key prefix used by everything in this folder. */
export const KEY_PREFIX = 'gta-kolkata:';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function safeStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Reads JSON from storage; any problem (missing, corrupt, blocked) gives null. */
export function readJson(store: Store | null, key: string): unknown {
  try {
    const raw = store?.getItem(key);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

export function writeJson(store: Store | null, key: string, value: unknown): void {
  try {
    store?.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: progress just won't persist */
  }
}

export const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Rupee amount with the rupee sign. */
export const rupees = (n: number): string => `₹${Math.round(n).toLocaleString('en-IN')}`;

/** "bn · en" for single-line text (toasts take the two parts separately). */
export const both = (b: Bi): string => `${b.bn} · ${b.en}`;
