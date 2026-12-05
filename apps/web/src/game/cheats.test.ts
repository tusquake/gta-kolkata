import { describe, expect, it, vi } from 'vitest';
import {
  CHEATS,
  CheatEngine,
  CheatTyper,
  isCodePrefix,
  MAX_CODE_LENGTH,
  letterOf,
  loadCheatCount,
  matchTail,
  saveCheatCount,
  type CheatApi,
} from './cheats';

function fakeApi(): { [K in keyof CheatApi]: ReturnType<typeof vi.fn> } & CheatApi {
  let monsoon = false;
  return {
    addMoney: vi.fn(),
    heal: vi.fn(),
    setHour: vi.fn(),
    setWeather: vi.fn((m: string) => (monsoon = m === 'monsoon')),
    isMonsoon: vi.fn(() => monsoon),
    spawnVehicle: vi.fn(),
    teleportToTramStop: vi.fn(),
    clearWanted: vi.fn(),
    setGodMode: vi.fn(),
    setSuperJump: vi.fn(),
    setTimeScale: vi.fn(),
    boost: vi.fn(),
    startPujaNight: vi.fn(),
    setKiteFestival: vi.fn(() => true),
  } as never;
}

describe('cheat registry', () => {
  it('has unique ALL-CAPS letter-only codes', () => {
    const codes = CHEATS.map((c) => c.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const c of codes) expect(c).toMatch(/^[A-Z]+$/);
    expect(codes).toHaveLength(15);
  });

  it('no code ends with another code (so none is shadowed)', () => {
    for (const a of CHEATS)
      for (const b of CHEATS) if (a !== b) expect(a.code.endsWith(b.code)).toBe(false);
  });

  it('every cheat has bilingual text', () => {
    for (const c of CHEATS) {
      expect(c.bengali.length).toBeGreaterThan(2);
      expect(c.english.length).toBeGreaterThan(2);
    }
  });
});

describe('matching', () => {
  it('letterOf maps key codes', () => {
    expect(letterOf('KeyR')).toBe('R');
    expect(letterOf('Digit1')).toBeNull();
    expect(letterOf('Space')).toBeNull();
  });

  it('matchTail is case-insensitive and anchored to the end', () => {
    expect(matchTail('xxrosogolla')?.code).toBe('ROSOGOLLA');
    expect(matchTail('ROSOGOLLAX')).toBeNull();
    expect(matchTail('ROSOGOLL')).toBeNull();
  });

  it('matches typed key codes and bare letters, with junk before', () => {
    const api = fakeApi();
    const e = new CheatEngine(api);
    expect(e.type('wasdqqNOPOLICE').map((c) => c.code)).toEqual(['NOPOLICE']);
    expect(api.clearWanted).toHaveBeenCalledTimes(1);
    for (const ch of 'AMAVASYA') e.press(`Key${ch}`);
    expect(api.setHour).toHaveBeenCalledWith(0);
  });

  it('ignores non-letter keys without breaking the buffer', () => {
    const api = fakeApi();
    const e = new CheatEngine(api);
    e.press('KeyR');
    e.press('ShiftLeft');
    e.press('Digit4');
    expect(e.pending).toBe('R');
    e.type('OSOGOLLA');
    expect(api.addMoney).toHaveBeenCalledWith(50_000);
  });

  it('wrong codes and near misses do nothing', () => {
    const api = fakeApi();
    const e = new CheatEngine(api);
    expect(e.type('ROSOGOLA')).toEqual([]); // one L short
    expect(e.type('ROSOGOLLLA')).toEqual([]); // extra L breaks it
    expect(e.type('MISHTIDO')).toEqual([]);
    expect(api.addMoney).not.toHaveBeenCalled();
    expect(api.heal).not.toHaveBeenCalled();
  });

  it('keeps the buffer no longer than the longest code', () => {
    const e = new CheatEngine(fakeApi());
    e.type('Q'.repeat(100));
    expect(e.pending.length).toBeLessThanOrEqual(MAX_CODE_LENGTH);
  });

  it('reset clears a half-typed code (pause)', () => {
    const api = fakeApi();
    const e = new CheatEngine(api);
    e.type('ROSOGO');
    e.reset();
    expect(e.type('LLA')).toEqual([]);
    expect(api.addMoney).not.toHaveBeenCalled();
    expect(e.type('ROSOGOLLA')).toHaveLength(1);
  });

  it('clears the buffer after a hit so it cannot fire twice from one typing', () => {
    const api = fakeApi();
    const e = new CheatEngine(api);
    e.type('ROSOGOLLA');
    e.type('A');
    expect(api.addMoney).toHaveBeenCalledTimes(1);
    e.type('ROSOGOLLA');
    expect(api.addMoney).toHaveBeenCalledTimes(2);
  });

  it('match() does not run the callback until run() is called', () => {
    const api = fakeApi();
    const e = new CheatEngine(api);
    let hit = null;
    for (const ch of 'MISHTIDOI') hit = e.match(ch) ?? hit;
    expect(hit?.code).toBe('MISHTIDOI');
    expect(api.heal).not.toHaveBeenCalled();
    e.run(hit!);
    expect(api.heal).toHaveBeenCalledTimes(1);
    expect(e.used).toBe(1);
  });
});

describe('each code calls the right callback', () => {
  const cases: [string, (api: ReturnType<typeof fakeApi>) => void][] = [
    ['ROSOGOLLA', (a) => expect(a.addMoney).toHaveBeenCalledWith(50_000)],
    ['MISHTIDOI', (a) => expect(a.heal).toHaveBeenCalledTimes(1)],
    ['CHAIPAANI', (a) => expect(a.setHour).toHaveBeenCalledWith(18)],
    ['BRISHTI', (a) => expect(a.setWeather).toHaveBeenCalledWith('monsoon')],
    ['AMAVASYA', (a) => expect(a.setHour).toHaveBeenCalledWith(0)],
    ['SOBUJSATHI', (a) => expect(a.spawnVehicle).toHaveBeenCalledWith('toto')],
    ['TAXIPLEASE', (a) => expect(a.spawnVehicle).toHaveBeenCalledWith('taxi')],
    ['TRAMTRAM', (a) => expect(a.teleportToTramStop).toHaveBeenCalledTimes(1)],
    ['NOPOLICE', (a) => expect(a.clearWanted).toHaveBeenCalledTimes(1)],
    ['LEGENDARY', (a) => expect(a.setGodMode).toHaveBeenCalledWith(true)],
    ['SUPERJUMP', (a) => expect(a.setSuperJump).toHaveBeenCalledWith(true)],
    ['SLOWMO', (a) => expect(a.setTimeScale).toHaveBeenCalledWith(0.5)],
    ['PUJOPUJO', (a) => expect(a.startPujaNight).toHaveBeenCalledTimes(1)],
    ['FLYCAR', (a) => expect(a.boost).toHaveBeenCalledWith(30)],
    ['GHURIPOTANG', (a) => expect(a.setKiteFestival).toHaveBeenCalledTimes(1)],
  ];

  it('covers every registered code', () => {
    expect(cases.map((c) => c[0]).sort()).toEqual(CHEATS.map((c) => c.code).sort());
  });

  for (const [code, check] of cases) {
    it(code, () => {
      const api = fakeApi();
      const e = new CheatEngine(api);
      const r = e.press('KeyZ') ?? e.type(code);
      expect(r).toBeTruthy();
      check(api);
      expect(e.used).toBe(1);
    });
  }
});

describe('toggles', () => {
  it('LEGENDARY, SUPERJUMP and SLOWMO switch on then off', () => {
    const api = fakeApi();
    const e = new CheatEngine(api);
    e.type('LEGENDARY');
    e.type('LEGENDARY');
    expect(api.setGodMode).toHaveBeenNthCalledWith(1, true);
    expect(api.setGodMode).toHaveBeenNthCalledWith(2, false);
    e.type('SUPERJUMP');
    e.type('SUPERJUMP');
    expect(api.setSuperJump).toHaveBeenNthCalledWith(2, false);
    e.type('SLOWMO');
    e.type('SLOWMO');
    expect(api.setTimeScale).toHaveBeenNthCalledWith(1, 0.5);
    expect(api.setTimeScale).toHaveBeenNthCalledWith(2, 1);
  });

  it('BRISHTI toggles monsoon and clear', () => {
    const api = fakeApi();
    const e = new CheatEngine(api);
    e.type('BRISHTI');
    e.type('BRISHTI');
    expect(api.setWeather).toHaveBeenNthCalledWith(1, 'monsoon');
    expect(api.setWeather).toHaveBeenNthCalledWith(2, 'clear');
  });

  it('GHURIPOTANG reports when the festival cannot be pinned', () => {
    const api = fakeApi();
    (api.setKiteFestival as ReturnType<typeof vi.fn>).mockReturnValue(false);
    const e = new CheatEngine(api);
    const r = e.press('G') ?? null;
    expect(r).toBeNull();
    let msg = null;
    for (const ch of 'HURIPOTANG') msg = e.press(ch) ?? msg;
    expect(msg?.message.english).toBe('Not available right now');
  });
});

describe('persistence', () => {
  it('stores and loads the cheat count safely', () => {
    const m = new Map<string, string>();
    const store = {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
    };
    expect(loadCheatCount(store)).toBe(0);
    saveCheatCount(store, 3);
    expect(loadCheatCount(store)).toBe(3);
    expect(loadCheatCount(null)).toBe(0);
    m.set('gta-kolkata:cheats-used', 'junk');
    expect(loadCheatCount(store)).toBe(0);
  });
});

describe('CheatTyper (holds back hotkeys while a code is being typed)', () => {
  const rig = () => {
    const swallowed: string[] = [];
    const replayed: string[][] = [];
    const matched: string[] = [];
    const t = new CheatTyper({
      swallow: (c) => swallowed.push(c),
      replay: (c) => replayed.push(c),
      matched: (d) => matched.push(d.code),
    });
    const type = (s: string) => s.split('').map((ch) => t.key(`Key${ch}`));
    return { t, swallowed, replayed, matched, type };
  };

  it('knows prefixes', () => {
    expect(isCodePrefix('ROSO')).toBe(true);
    expect(isCodePrefix('ROSOGOLLA')).toBe(true);
    expect(isCodePrefix('ROSOGOLLAX')).toBe(false);
    expect(isCodePrefix('')).toBe(false);
    expect(isCodePrefix('Q')).toBe(false);
  });

  it('swallows every letter of a code and reports the match', () => {
    const r = rig();
    expect(r.type('ROSOGOLLA').every(Boolean)).toBe(true);
    expect(r.swallowed).toHaveLength(9);
    expect(r.matched).toEqual(['ROSOGOLLA']);
    expect(r.replayed).toEqual([]);
    expect(r.t.pending).toBe('');
  });

  it('lets unrelated keys through untouched', () => {
    const r = rig();
    expect(r.type('QEI')).toEqual([false, false, false]);
    expect(r.t.key('Space')).toBe(false);
    expect(r.swallowed).toEqual([]);
  });

  it('replays held keys when the typing is not a code', () => {
    const r = rig();
    r.type('ROS');
    r.type('I'); // not a continuation
    expect(r.replayed).toEqual([['KeyR', 'KeyO', 'KeyS']]);
    expect(r.matched).toEqual([]);
  });

  it('a lone first letter is replayed by flush (timeout)', () => {
    const r = rig();
    r.type('F');
    expect(r.swallowed).toEqual(['KeyF']);
    r.t.flush();
    expect(r.replayed).toEqual([['KeyF']]);
    r.t.flush();
    expect(r.replayed).toHaveLength(1);
  });

  it('restarts a code after a mistake, even with the same first letter', () => {
    const r = rig();
    r.type('ROSOGOLA'); // missed an L: breaks at the final A
    expect(r.replayed).toHaveLength(1);
    r.type('RROSOGOLLA');
    expect(r.matched).toEqual(['ROSOGOLLA']);
  });

  it('reset drops held keys silently', () => {
    const r = rig();
    r.type('ROS');
    r.t.reset();
    expect(r.t.pending).toBe('');
    r.t.flush();
    expect(r.replayed).toEqual([]);
    r.type('ROSOGOLLA');
    expect(r.matched).toEqual(['ROSOGOLLA']);
  });

  it('every registered code can be typed through the gate', () => {
    for (const c of CHEATS) {
      const r = rig();
      r.type(c.code);
      expect(r.matched).toEqual([c.code]);
    }
  });
});

describe('cheat toast message', () => {
  it('falls back to the cheat text when the API call returns a non-message value', () => {
    const api = fakeApi();
    (api.addMoney as ReturnType<typeof vi.fn>).mockReturnValue(1234);
    const engine = new CheatEngine(api);
    const def = CHEATS.find((c) => c.code === 'ROSOGOLLA')!;
    const msg = engine.run(def);
    expect(msg.bengali).toBe(def.bengali);
    expect(msg.english).toBe(def.english);
  });
});
