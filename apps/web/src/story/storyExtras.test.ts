import { describe, expect, it } from 'vitest';
import { ALL_MISSIONS } from '../missions/catalog';
import type { KV } from '../progress/store';
import { Bonds, MILESTONES, TALK_DAILY_CAP, giftFor, missionNpcs } from './bonds';
import { HIDDEN_MISSIONS, HIDDEN_SPECS, HiddenTracker, inHours } from './hiddenMissions';
import { MedalBook, medalFor, parSeconds, thresholds } from './medals';

const mem = (): KV => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};

describe('bonds', () => {
  it('talking is capped per day and resets next day', () => {
    const b = new Bonds(null);
    let total = 0;
    for (let i = 0; i < 10; i++) total += b.talk('thakuma', 1).gained;
    expect(total).toBe(TALK_DAILY_CAP);
    expect(b.talk('thakuma', 2).gained).toBeGreaterThan(0);
  });
  it('one gift per day; milestones pay once; lines unlock at 25', () => {
    const b = new Bonds(null);
    expect(b.gift('pishi', 1).ok).toBe(true);
    expect(b.gift('pishi', 1).ok).toBe(false);
    let crossed = 0;
    for (let i = 0; i < 20; i++) crossed += b.missionDone('pishi').length;
    expect(crossed).toBe(MILESTONES.length);
    expect(b.value('pishi')).toBe(100);
    expect(b.linesUnlocked('pishi')).toBe(true);
    expect(b.hearts('pishi')).toBe(5);
    expect(b.priceFactor()).toBeLessThan(1);
  });
  it('persists', () => {
    const kv = mem();
    const b = new Bonds(kv);
    b.talk('montu', 1);
    b.flush();
    expect(new Bonds(kv).value('montu')).toBeGreaterThan(0);
  });
  it('finds story characters of missions and has gifts', () => {
    const ids = ALL_MISSIONS.flatMap(missionNpcs);
    expect(ids.length).toBeGreaterThan(5);
    expect(giftFor('thakuma').price).toBeGreaterThan(0);
  });
});

describe('medals', () => {
  const def = ALL_MISSIONS.find((m) => m.id === 'howrah-race')!;
  it('derives thresholds from the time limit', () => {
    const t = thresholds(def);
    expect(t.gold).toBeLessThan(t.silver);
    expect(t.silver).toBeLessThan(t.bronze);
    expect(medalFor(def, t.gold)).toBe('gold');
    expect(medalFor(def, t.silver)).toBe('silver');
    expect(medalFor(def, t.bronze)).toBe('bronze');
    expect(medalFor(def, t.bronze + 1)).toBeNull();
  });
  it('estimates par for every mission', () => {
    for (const m of ALL_MISSIONS) expect(parSeconds(m)).toBeGreaterThanOrEqual(20);
  });
  it('keeps the best medal and time', () => {
    const book = new MedalBook(mem());
    const t = thresholds(def);
    expect(book.record(def, t.silver, 100).medal).toBe('silver');
    const r = book.record(def, t.bronze, 50);
    expect(r.upgraded).toBe(false);
    expect(book.medalOf(def.id)).toBe('silver');
    expect(book.record(def, t.gold, 200).upgraded).toBe(true);
    expect(book.get(def.id)!.plays).toBe(3);
  });
});

describe('hidden missions', () => {
  it('has 5 specs matching 5 missions in the catalog', () => {
    expect(HIDDEN_SPECS).toHaveLength(5);
    for (const s of HIDDEN_SPECS)
      expect(HIDDEN_MISSIONS.some((m) => m.id === s.missionId)).toBe(true);
    for (const m of HIDDEN_MISSIONS) expect(ALL_MISSIONS).toContain(m);
  });
  it('handles hour windows that wrap midnight', () => {
    expect(inHours(23, [21, 4])).toBe(true);
    expect(inHours(2, [21, 4])).toBe(true);
    expect(inHours(12, [21, 4])).toBe(false);
    expect(inHours(6, [5, 8])).toBe(true);
  });
  it('discovers by reach, read and talk only under the right conditions', () => {
    const t = new HiddenTracker(null);
    const reach = HIDDEN_SPECS.find((s) => s.kind === 'reach' && !s.hours)!;
    const read = HIDDEN_SPECS.find((s) => s.kind === 'read')!;
    const talk = HIDDEN_SPECS.find((s) => s.kind === 'talk' && s.hours![0] === 5)!;
    expect(t.isHidden(reach.missionId)).toBe(true);
    expect(t.check({ x: reach.at.x + 50, z: reach.at.z }, 12)).toHaveLength(0);
    expect(t.check(reach.at, 12).map((s) => s.missionId)).toEqual([reach.missionId]);
    expect(t.isHidden(reach.missionId)).toBe(false);
    expect(t.check(read.at, 12, 'none')).toHaveLength(0);
    expect(t.check(read.at, 12, 'interact')).toHaveLength(1);
    expect(t.check(talk.at, 12, 'talk')).toHaveLength(0);
    expect(t.check(talk.at, 6, 'talk')).toHaveLength(1);
  });
});
