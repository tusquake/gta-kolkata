/**
 * Cheat codes, classic-GTA style: type a word while playing. Pure logic: `CheatEngine` keeps a short
 * buffer of recent letters and, when the tail of the buffer is a whole code, runs the matching
 * callback on a `CheatApi` the game supplies. All codes are original and Kolkata-flavoured.
 */

export interface CheatMessage {
  bengali: string;
  english: string;
}

/** What the game lets cheats do. Callbacks that need a system that is missing may be no-ops. */
export interface CheatApi {
  addMoney(rupees: number): void;
  /** Full health and stamina. */
  heal(): void;
  setHour(hour: number): void;
  /** Sets the weather outright. */
  setWeather(mode: 'clear' | 'monsoon'): void;
  isMonsoon(): boolean;
  /** Parks a vehicle (by spec id) beside the player. */
  spawnVehicle(specId: string): void;
  teleportToTramStop(): void;
  clearWanted(): void;
  setGodMode(on: boolean): void;
  setSuperJump(on: boolean): void;
  /** 1 = normal, 0.5 = slow motion. */
  setTimeScale(scale: number): void;
  /** The vehicle you drive gets a speed boost for `seconds`. */
  boost(seconds: number): void;
  /** Starts the Pandal Parikrama Night event (and sets 20:00). */
  startPujaNight(): void;
  /** Pins the Vishwakarma Puja (kite festival); false when not possible. */
  setKiteFestival(): boolean;
}

/** Cheat toggles that the engine remembers. */
export interface CheatToggles {
  godMode: boolean;
  superJump: boolean;
  slowMo: boolean;
}

export interface CheatDef {
  /** ALL CAPS letters only. */
  code: string;
  bengali: string;
  english: string;
  /** Runs the cheat; returns the toast to show (defaults to bengali/english of the def). */
  run(api: CheatApi, toggles: CheatToggles): CheatMessage | void;
}

const BOOST_SECONDS = 30;

export const CHEATS: readonly CheatDef[] = [
  {
    code: 'ROSOGOLLA',
    bengali: 'রসগোল্লা! +₹৫০,০০০',
    english: 'Rosogolla! +₹50,000',
    run: (a) => a.addMoney(50_000),
  },
  {
    code: 'MISHTIDOI',
    bengali: 'মিষ্টি দই: শরীর চাঙ্গা',
    english: 'Mishti doi: full health and stamina',
    run: (a) => a.heal(),
  },
  {
    code: 'CHAIPAANI',
    bengali: 'চা-পানির সময়: সন্ধ্যা ৬টা',
    english: 'Chai-paani time: 18:00',
    run: (a) => a.setHour(18),
  },
  {
    code: 'BRISHTI',
    bengali: 'বৃষ্টি বদল',
    english: 'Weather swapped',
    run: (a) => {
      const monsoon = !a.isMonsoon();
      a.setWeather(monsoon ? 'monsoon' : 'clear');
      return monsoon
        ? { bengali: 'ঝমঝম বৃষ্টি!', english: 'Monsoon on' }
        : { bengali: 'আকাশ পরিষ্কার', english: 'Clear skies' };
    },
  },
  {
    code: 'AMAVASYA',
    bengali: 'অমাবস্যা: মাঝরাত',
    english: 'Amavasya: midnight',
    run: (a) => a.setHour(0),
  },
  {
    code: 'SOBUJSATHI',
    bengali: 'সবুজ সাথী: একটা টোটো এসেছে',
    english: 'Sobuj Sathi: a toto appears beside you',
    run: (a) => a.spawnVehicle('toto'),
  },
  {
    code: 'TAXIPLEASE',
    bengali: 'ট্যাক্সি! ট্যাক্সি!',
    english: 'Taxi please: a yellow cab appears',
    run: (a) => a.spawnVehicle('taxi'),
  },
  {
    code: 'TRAMTRAM',
    bengali: 'ট্রাম-ট্রাম: ট্রাম স্টপে',
    english: 'Tram tram: off to the nearest tram stop',
    run: (a) => a.teleportToTramStop(),
  },
  {
    code: 'NOPOLICE',
    bengali: 'পুলিশ নেই: সব শান্ত',
    english: 'No police: all calm',
    run: (a) => a.clearWanted(),
  },
  {
    code: 'LEGENDARY',
    bengali: 'কিংবদন্তি',
    english: 'Legendary',
    run: (a, t) => {
      t.godMode = !t.godMode;
      a.setGodMode(t.godMode);
      return t.godMode
        ? { bengali: 'কিংবদন্তি: অজেয়', english: 'Legendary: god mode on' }
        : { bengali: 'কিংবদন্তি বন্ধ', english: 'Legendary: god mode off' };
    },
  },
  {
    code: 'SUPERJUMP',
    bengali: 'সুপার লাফ',
    english: 'Super jump',
    run: (a, t) => {
      t.superJump = !t.superJump;
      a.setSuperJump(t.superJump);
      return t.superJump
        ? { bengali: 'সুপার লাফ চালু', english: 'Super jump on' }
        : { bengali: 'সুপার লাফ বন্ধ', english: 'Super jump off' };
    },
  },
  {
    code: 'SLOWMO',
    bengali: 'ধীরে-ধীরে',
    english: 'Slow motion',
    run: (a, t) => {
      t.slowMo = !t.slowMo;
      a.setTimeScale(t.slowMo ? 0.5 : 1);
      return t.slowMo
        ? { bengali: 'ধীর গতি চালু', english: 'Slow motion on' }
        : { bengali: 'স্বাভাবিক গতি', english: 'Slow motion off' };
    },
  },
  {
    code: 'PUJOPUJO',
    bengali: 'পুজো পুজো! প্যান্ডেল পরিক্রমার রাত',
    english: 'Pujo pujo! Pandal Parikrama Night begins',
    run: (a) => a.startPujaNight(),
  },
  {
    code: 'FLYCAR',
    bengali: 'উড়ন্ত গতি: ৩০ সেকেন্ড',
    english: 'Fly car: speed boost for 30 s',
    run: (a) => a.boost(BOOST_SECONDS),
  },
  {
    code: 'GHURIPOTANG',
    bengali: 'ঘুড়ি-পতঙ্গ: বিশ্বকর্মা পুজো',
    english: 'Ghuri potang: kite season (Vishwakarma Puja)',
    run: (a) =>
      a.setKiteFestival()
        ? undefined
        : { bengali: 'এখন সম্ভব নয়', english: 'Not available right now' },
  },
];

/** Longest code, so the buffer never grows past it. */
export const MAX_CODE_LENGTH = Math.max(...CHEATS.map((c) => c.code.length));

/** 'KeyR' -> 'R'; anything that is not a letter key -> null. */
export function letterOf(code: string): string | null {
  const m = /^Key([A-Z])$/.exec(code);
  return m ? m[1]! : null;
}

/** The cheat whose code is the tail of `buffer` (case-insensitive), if any. */
export function matchTail(buffer: string, cheats: readonly CheatDef[] = CHEATS): CheatDef | null {
  const b = buffer.toUpperCase();
  for (const c of cheats) if (b.endsWith(c.code)) return c;
  return null;
}

export class CheatEngine {
  private buffer = '';
  readonly toggles: CheatToggles = { godMode: false, superJump: false, slowMo: false };
  /** Number of cheats activated so far (for the "may disable achievements" counter). */
  used = 0;

  constructor(
    private readonly api: CheatApi,
    private readonly cheats: readonly CheatDef[] = CHEATS,
  ) {}

  get pending(): string {
    return this.buffer;
  }

  /** Forget what was typed (call on pause, panels, mini-games). */
  reset(): void {
    this.buffer = '';
  }

  /**
   * Adds a letter (a KeyboardEvent.code like 'KeyR', or a bare letter). Non-letters are ignored.
   * Returns the cheat completed by this key without running it, and clears the buffer.
   */
  match(key: string): CheatDef | null {
    const letter = letterOf(key) ?? (/^[A-Za-z]$/.test(key) ? key.toUpperCase() : null);
    if (!letter) return null;
    const max = Math.max(...this.cheats.map((c) => c.code.length));
    this.buffer = (this.buffer + letter).slice(-max);
    const hit = matchTail(this.buffer, this.cheats);
    if (hit) this.buffer = '';
    return hit;
  }

  /** Runs a matched cheat and returns the message to toast. */
  run(def: CheatDef): CheatMessage {
    this.used++;
    const msg = def.run(this.api, this.toggles);
    // Some cheats return the API call's own result (a number, say): only a real message counts.
    const custom = msg && typeof msg === 'object' && 'bengali' in msg ? msg : null;
    return custom ?? { bengali: def.bengali, english: def.english };
  }

  /** match + run in one go. */
  press(key: string): { def: CheatDef; message: CheatMessage } | null {
    const def = this.match(key);
    return def ? { def, message: this.run(def) } : null;
  }

  /** Types a whole string of letters; returns every cheat it triggered (for tests and the console). */
  type(text: string): CheatDef[] {
    const out: CheatDef[] = [];
    for (const ch of text) {
      const r = this.press(ch);
      if (r) out.push(r.def);
    }
    return out;
  }
}

export interface TyperHooks {
  /** Stop the game from reacting to this key press (it may be part of a code). */
  swallow(code: string): void;
  /** Give held-back key presses back to the game (the typing was not a code after all). */
  replay(codes: string[]): void;
  /** A whole code was typed. */
  matched(def: CheatDef): void;
}

/** True when `text` is the start of some code (or a whole one). */
export function isCodePrefix(text: string, cheats: readonly CheatDef[] = CHEATS): boolean {
  return text.length > 0 && cheats.some((c) => c.code.startsWith(text));
}

/**
 * Sits in front of the game's hotkeys. Letters that could be the start of a code are held back (so
 * typing ROSOGOLLA does not open the codex or the shop on the way); when the typing turns out not to
 * be a code, `flush()` replays them so normal hotkeys only feel a short delay.
 */
export class CheatTyper {
  private held = '';
  private heldCodes: string[] = [];

  constructor(
    private readonly hooks: TyperHooks,
    private readonly cheats: readonly CheatDef[] = CHEATS,
  ) {}

  get pending(): string {
    return this.held;
  }

  /** Returns true when the key was held back or completed a code. */
  key(code: string): boolean {
    const letter = letterOf(code);
    if (!letter) return false;
    const cand = this.held + letter;
    if (isCodePrefix(cand, this.cheats)) return this.hold(cand, code);
    this.flush();
    return isCodePrefix(letter, this.cheats) ? this.hold(letter, code) : false;
  }

  private hold(cand: string, code: string): true {
    this.held = cand;
    this.heldCodes.push(code);
    this.hooks.swallow(code);
    const whole = this.cheats.find((c) => c.code === cand);
    if (whole) {
      this.held = '';
      this.heldCodes = [];
      this.hooks.matched(whole);
    }
    return true;
  }

  /** Hands any held keys back to the game. */
  flush(): void {
    if (!this.heldCodes.length) return;
    const codes = this.heldCodes;
    this.held = '';
    this.heldCodes = [];
    this.hooks.replay(codes);
  }

  /** Forget everything without replaying (pause, panels). */
  reset(): void {
    this.held = '';
    this.heldCodes = [];
  }
}

const STORE_KEY = 'gta-kolkata:cheats-used';

/** Persisted count of cheats used (so a save can say "cheats used"). */
export function loadCheatCount(store: { getItem(k: string): string | null } | null): number {
  try {
    const n = Number(store?.getItem(STORE_KEY));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

export function saveCheatCount(
  store: { setItem(k: string, v: string): void } | null,
  n: number,
): void {
  try {
    store?.setItem(STORE_KEY, String(n));
  } catch {
    /* ignore */
  }
}
