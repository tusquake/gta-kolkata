import { describe, expect, it } from 'vitest';
import {
  DailyChallengeState,
  dateKey,
  generateChallenge,
  hashSeed,
  loadDaily,
  saveDaily,
  seededRng,
  shareText,
  type NamedPlace,
} from './dailyChallenge';

const pool: NamedPlace[] = Array.from({ length: 12 }, (_, i) => ({
  id: `L${i}`,
  bengali: `স্থান ${i}`,
  english: `Place ${i}`,
  x: (i % 4) * 300,
  z: Math.floor(i / 4) * 300,
}));

const days = (n: number): string[] =>
  Array.from({ length: n }, (_, i) => dateKey(new Date(2026, 11, 1 + i)));

const memory = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
};

describe('seeding', () => {
  it('formats the local date', () => {
    expect(dateKey(new Date(2026, 11, 5))).toBe('2026-12-05');
    expect(dateKey(new Date(2026, 0, 9))).toBe('2026-01-09');
  });

  it('hash and rng are deterministic', () => {
    expect(hashSeed('a')).toBe(hashSeed('a'));
    expect(hashSeed('a')).not.toBe(hashSeed('b'));
    const a = seededRng(5);
    const b = seededRng(5);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    for (let i = 0; i < 100; i++) {
      const v = a();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('generateChallenge', () => {
  it('is the same for the same date', () => {
    for (const d of days(20))
      expect(generateChallenge(d, pool)).toEqual(generateChallenge(d, pool));
  });

  it('differs between dates and covers every template over a month', () => {
    const list = days(40).map((d) => generateChallenge(d, pool));
    const distinct = new Set(
      list.map((c) =>
        JSON.stringify([c.kind, c.target, c.windowSeconds, c.places?.map((p) => p.id)]),
      ),
    );
    expect(distinct.size).toBeGreaterThanOrEqual(10);
    expect(new Set(list.map((c) => c.kind))).toEqual(
      new Set(['deliver', 'landmarks', 'minigame', 'food']),
    );
    expect(JSON.stringify(list[0])).not.toBe(JSON.stringify(list[1]));
  });

  it('has bilingual text and sane parameters', () => {
    for (const d of days(60)) {
      const c = generateChallenge(d, pool);
      expect(c.bengali.length).toBeGreaterThan(3);
      expect(c.english.length).toBeGreaterThan(3);
      expect(c.date).toBe(d);
      if (c.kind === 'deliver') {
        expect(c.target).toBeGreaterThanOrEqual(2);
        expect(c.target).toBeLessThanOrEqual(4);
        expect(c.windowSeconds).toBeGreaterThanOrEqual(300);
      }
      if (c.kind === 'landmarks') {
        expect(c.places).toHaveLength(3);
        expect(new Set(c.places!.map((p) => p.id)).size).toBe(3);
        expect(c.target).toBe(3);
      }
      if (c.kind === 'food') expect(c.target).toBe(3);
    }
  });

  it('never picks landmarks when the pool is too small', () => {
    for (const d of days(60))
      expect(generateChallenge(d, pool.slice(0, 2)).kind).not.toBe('landmarks');
  });
});

const make = (kind: string, d = 0): DailyChallengeState => {
  for (let i = d; i < d + 400; i++) {
    const c = generateChallenge(dateKey(new Date(2027, 0, 1 + i)), pool);
    if (c.kind === kind) return new DailyChallengeState(c);
  }
  throw new Error('no such template');
};

describe('progress', () => {
  it('food: counts only different foods', () => {
    const s = make('food');
    s.onEvent('ate:fuchka');
    s.onEvent('ate:fuchka');
    expect(s.progress).toBe(1);
    s.onEvent('ate:jhalmuri');
    s.onEvent('minigame:ludo:win');
    expect(s.progress).toBe(2);
    s.update(100);
    s.onEvent('ate:payesh');
    expect(s.done).toBe(true);
    expect(s.result).toBe(100);
    expect(s.onEvent('ate:singara')).toBe(false);
  });

  it('minigame: a win completes it, a loss event does not exist', () => {
    const s = make('minigame');
    expect(s.onEvent('ate:fuchka')).toBe(false);
    expect(s.onEvent('minigame:carrom:win')).toBe(true);
    expect(s.done).toBe(true);
  });

  it('clock only runs after first progress', () => {
    const s = make('minigame');
    s.update(50);
    expect(s.elapsed).toBe(0);
    s.onEvent('minigame:carrom:win');
    expect(s.result).toBe(0);
  });

  it('deliver: counts deliveries, resets when the window is exceeded', () => {
    const s = make('deliver');
    const w = s.challenge.windowSeconds!;
    s.onEvent('delivered:idol');
    expect(s.progress).toBe(1);
    s.update(w + 1);
    expect(s.progress).toBe(0);
    expect(s.started).toBe(false);
    for (let i = 0; i < s.challenge.target; i++) {
      s.update(5);
      s.onEvent('delivered:flowers');
    }
    expect(s.done).toBe(true);
  });

  it('landmarks: only in order', () => {
    const s = make('landmarks');
    const [a, b, c] = s.challenge.places!;
    expect(s.nextPlace?.id).toBe(a!.id);
    expect(s.onAtPlace(b!.id)).toBe(false);
    expect(s.onAtPlace(a!.id)).toBe(true);
    expect(s.onAtPlace(a!.id)).toBe(false);
    expect(s.onAtPlace(null)).toBe(false);
    s.update(61);
    s.onAtPlace(b!.id);
    expect(s.nextPlace?.id).toBe(c!.id);
    s.onAtPlace(c!.id);
    expect(s.done).toBe(true);
    expect(s.result).toBe(61);
    expect(s.nextPlace).toBeNull();
  });
});

describe('share text and persistence', () => {
  it('formats the result', () => {
    expect(shareText('2026-12-05', true, 161)).toBe('GTA Kolkata Daily 2026-12-05 ✓ 2:41');
    expect(shareText('2026-12-05', false, null)).toBe('GTA Kolkata Daily 2026-12-05 …');
    const s = make('minigame');
    s.update(0);
    s.onEvent('minigame:x:win');
    expect(s.shareText()).toBe(`GTA Kolkata Daily ${s.challenge.date} ✓ 0:00`);
  });

  it('saves and restores completion for the same day only', () => {
    const store = memory();
    const s = make('food');
    s.onEvent('ate:a');
    s.update(30);
    saveDaily(s, store);
    expect(s.changedSinceSave).toBe(false);
    const again = loadDaily(s.challenge, store);
    expect(again.progress).toBe(1);
    expect(again.elapsed).toBe(30);
    again.onEvent('ate:a'); // remembered food, not double counted
    expect(again.progress).toBe(1);
    const other = { ...s.challenge, date: '2030-01-01' };
    expect(loadDaily(other, store).progress).toBe(0);
  });

  it('survives corrupt storage', () => {
    const store = memory();
    store.setItem('gta-kolkata:daily', '{nope');
    const c = generateChallenge('2026-12-05', pool);
    expect(loadDaily(c, store).progress).toBe(0);
    expect(loadDaily(c, null).done).toBe(false);
  });
});
