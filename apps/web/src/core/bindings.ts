/**
 * Key bindings: action -> physical key code. Rebinding works by translating physical keys into the
 * action's canonical (default) code as they enter `Input`, so every `input.pressed('KeyF')` call
 * site keeps working unchanged. `input.pressedAction('enter')` is the preferred way for new code.
 */

export interface ActionDef {
  id: string;
  /** Canonical code: what game code checks, and the default physical key. */
  code: string;
  bengali: string;
  english: string;
}

export const ACTIONS: readonly ActionDef[] = [
  { id: 'forward', code: 'KeyW', bengali: 'সামনে', english: 'Move forward' },
  { id: 'back', code: 'KeyS', bengali: 'পেছনে', english: 'Move back' },
  { id: 'left', code: 'KeyA', bengali: 'বাঁয়ে', english: 'Move left' },
  { id: 'right', code: 'KeyD', bengali: 'ডানে', english: 'Move right' },
  { id: 'run', code: 'ShiftLeft', bengali: 'দৌড়', english: 'Run' },
  { id: 'jump', code: 'Space', bengali: 'লাফ / হ্যান্ডব্রেক', english: 'Jump / handbrake' },
  { id: 'enter', code: 'KeyF', bengali: 'ওঠা / নামা', english: 'Enter / exit vehicle' },
  { id: 'mission', code: 'KeyE', bengali: 'মিশন / কাজ', english: 'Mission / interact' },
  { id: 'horn', code: 'KeyH', bengali: 'হর্ন', english: 'Horn' },
  { id: 'punch', code: 'Period', bengali: 'ঘুষি', english: 'Punch' },
  { id: 'kick', code: 'Comma', bengali: 'লাথি', english: 'Kick' },
  { id: 'talk', code: 'KeyX', bengali: 'কথা বলো', english: 'Talk' },
  { id: 'eat', code: 'KeyQ', bengali: 'খাও', english: 'Eat' },
  { id: 'map', code: 'KeyI', bengali: 'মানচিত্র', english: 'Map' },
  { id: 'photo', code: 'KeyC', bengali: 'ছবি তোলা', english: 'Photo mode' },
  { id: 'missionLog', code: 'Digit1', bengali: 'মিশন খাতা', english: 'Mission log' },
  { id: 'radio', code: 'KeyN', bengali: 'রেডিও', english: 'Next radio station' },
  { id: 'garage', code: 'KeyY', bengali: 'গ্যারেজ', english: 'Garage' },
  { id: 'phrasebook', code: 'KeyK', bengali: 'কথার খাতা', english: 'Phrasebook' },
  { id: 'letters', code: 'KeyL', bengali: 'চিঠি', english: 'Letters' },
  { id: 'codex', code: 'KeyO', bengali: 'কোডেক্স', english: 'Codex' },
  { id: 'achievements', code: 'KeyJ', bengali: 'অর্জন', english: 'Achievements' },
  { id: 'shop', code: 'KeyB', bengali: 'দোকান', english: 'Shop' },
  { id: 'settings', code: 'KeyU', bengali: 'সেটিংস', english: 'Settings' },
  { id: 'guide', code: 'Slash', bengali: 'গাইড', english: 'Guide hints' },
];

/** Keys that keep a fixed meaning (menus, cheats, debug, other panels) and cannot be bound. */
export const RESERVED_CODES: ReadonlySet<string> = new Set([
  'Escape',
  'Backquote',
  'F3',
  'Tab',
  'Enter',
  'KeyP',
  'KeyG',
  'KeyV',
  'KeyT',
  'Digit2',
  'Digit3',
  'Digit4',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Equal',
  'Minus',
  'BracketLeft',
  'BracketRight',
]);

const DEFAULT_BY_ID: ReadonlyMap<string, string> = new Map(ACTIONS.map((a) => [a.id, a.code]));
const DEFAULT_CODES: ReadonlySet<string> = new Set(ACTIONS.map((a) => a.code));
const CODE_RE = /^[A-Za-z0-9]{1,20}$/;
const KEY = 'gta-kolkata:bindings';

export const defaultCode = (action: string): string | undefined => DEFAULT_BY_ID.get(action);

/** Human label for a KeyboardEvent.code ("KeyW" -> "W", "Period" -> "."). */
export function codeLabel(code: string): string {
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  const map: Record<string, string> = {
    Space: 'Space',
    ShiftLeft: 'Shift',
    ShiftRight: 'R-Shift',
    ControlLeft: 'Ctrl',
    AltLeft: 'Alt',
    Period: '.',
    Comma: ',',
    Slash: '/',
    Semicolon: ';',
    Quote: "'",
    Backslash: '\\',
  };
  return map[code] ?? code;
}

export type SetResult =
  | { ok: true; swappedWith?: string }
  | { ok: false; reason: 'reserved' | 'invalid' | 'unknown' };

type Store = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export class Bindings {
  private readonly map = new Map<string, string>();
  private reverse = new Map<string, string>();
  private readonly listeners: Array<() => void> = [];

  constructor(private readonly storage: Store | null = defaultStore()) {
    this.resetMap();
    this.load();
  }

  private resetMap(): void {
    this.map.clear();
    for (const a of ACTIONS) this.map.set(a.id, a.code);
    this.rebuild();
  }

  private rebuild(): void {
    this.reverse = new Map([...this.map].map(([a, c]) => [c, a]));
  }

  codeFor(action: string): string {
    return this.map.get(action) ?? DEFAULT_BY_ID.get(action) ?? '';
  }

  actionForCode(code: string): string | undefined {
    return this.reverse.get(code);
  }

  isDefault(action: string): boolean {
    return this.codeFor(action) === DEFAULT_BY_ID.get(action);
  }

  onChange(fn: () => void): void {
    this.listeners.push(fn);
  }

  /**
   * Physical key -> canonical code the game checks. null = swallowed (that key's old action moved
   * elsewhere). Keys that are not part of the table pass through unchanged.
   */
  translate(physical: string): string | null {
    const a = this.reverse.get(physical);
    if (a) return DEFAULT_BY_ID.get(a) ?? physical;
    return DEFAULT_CODES.has(physical) ? null : physical;
  }

  /** Binds `action` to `code`; when another action holds it the two swap keys. */
  set(action: string, code: string): SetResult {
    if (!DEFAULT_BY_ID.has(action)) return { ok: false, reason: 'unknown' };
    if (!CODE_RE.test(code)) return { ok: false, reason: 'invalid' };
    if (RESERVED_CODES.has(code)) return { ok: false, reason: 'reserved' };
    const old = this.codeFor(action);
    if (old === code) return { ok: true };
    const other = this.reverse.get(code);
    if (other) this.map.set(other, old);
    this.map.set(action, code);
    this.rebuild();
    this.persist();
    this.emit();
    return other ? { ok: true, swappedWith: other } : { ok: true };
  }

  reset(action: string): void {
    const def = DEFAULT_BY_ID.get(action);
    if (def) this.set(action, def);
  }

  resetAll(): void {
    this.resetMap();
    this.persist();
    this.emit();
  }

  /** Only non-default bindings are stored. */
  overrides(): Record<string, string> {
    const o: Record<string, string> = {};
    for (const [a, c] of this.map) if (c !== DEFAULT_BY_ID.get(a)) o[a] = c;
    return o;
  }

  /** Applies untrusted data: invalid, reserved or duplicate entries are ignored. */
  restore(raw: unknown): void {
    this.resetMap();
    if (raw && typeof raw === 'object') {
      const used = new Set<string>();
      for (const [a, c] of Object.entries(raw as Record<string, unknown>)) {
        if (!DEFAULT_BY_ID.has(a) || typeof c !== 'string') continue;
        if (!CODE_RE.test(c) || RESERVED_CODES.has(c) || used.has(c)) continue;
        used.add(c);
        this.map.set(a, c);
      }
      // A code taken by an override must not also stay on another action's default.
      const seen = new Set<string>();
      for (const [a, c] of this.map) {
        if (seen.has(c)) this.map.set(a, DEFAULT_BY_ID.get(a)!);
        seen.add(c);
      }
      const final = new Set<string>();
      let clash = false;
      for (const c of this.map.values()) {
        if (final.has(c)) clash = true;
        final.add(c);
      }
      if (clash) this.resetMap();
    }
    this.rebuild();
  }

  private load(): void {
    try {
      const t = this.storage?.getItem(KEY);
      if (t) this.restore(JSON.parse(t));
    } catch {
      this.resetMap();
    }
  }

  private persist(): void {
    try {
      this.storage?.setItem(KEY, JSON.stringify(this.overrides()));
    } catch {
      /* storage blocked */
    }
  }

  private emit(): void {
    for (const l of this.listeners) l();
  }
}
