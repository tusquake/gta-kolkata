import { describe, expect, it } from 'vitest';
import { PROPERTIES, PropertyLedger, WAKE_HOUR, sleepFrom, MAX_PENDING_DAYS } from './properties';
import { fareFor, quote, travelBlock } from './quickTravel';
import {
  GHOST_STEP,
  GhostRecorder,
  MEDAL_REWARD,
  RACES,
  RaceBook,
  RaceRun,
  ghostAt,
  medalFor,
  medalReward,
  medalTimes,
  raceLength,
} from './races';

describe('properties', () => {
  it('offers 3 flats and 2 tea stalls priced 5k to 60k', () => {
    expect(PROPERTIES.filter((p) => p.kind === 'flat')).toHaveLength(3);
    expect(PROPERTIES.filter((p) => p.kind === 'stall')).toHaveLength(2);
    for (const p of PROPERTIES) {
      expect(p.price).toBeGreaterThanOrEqual(5000);
      expect(p.price).toBeLessThanOrEqual(60000);
      expect(p.incomePerDay).toBeGreaterThan(0);
    }
  });

  it('buys once, needs funds, earns per day and collects', () => {
    const l = new PropertyLedger();
    expect(l.buy('flat-park-street', 100)).toEqual({ ok: false, reason: 'funds' });
    expect(l.buy('nope', 1e9)).toEqual({ ok: false, reason: 'unknown' });
    const r = l.buy('stall-esplanade', 6000);
    expect(r).toEqual({ ok: true, cost: 5000, rupees: 1000 });
    expect(l.buy('stall-esplanade', 1e9)).toEqual({ ok: false, reason: 'owned' });
    l.accrue(2);
    expect(l.pendingOf('stall-esplanade')).toBe(300);
    expect(l.collectAll()).toBe(300);
    expect(l.totalPending()).toBe(0);
    l.accrue(100);
    expect(l.pendingOf('stall-esplanade')).toBe(150 * MAX_PENDING_DAYS);
  });

  it('only flats are rest points; save round-trips and rejects junk', () => {
    const l = new PropertyLedger();
    l.buy('flat-shyambazar', 1e6);
    l.buy('stall-maidan', 1e6);
    l.accrue(1);
    expect(l.canRestAt('flat-shyambazar')).toBe(true);
    expect(l.canRestAt('stall-maidan')).toBe(false);
    const back = PropertyLedger.fromJSON(JSON.parse(JSON.stringify(l.toJSON())));
    expect(back.has('flat-shyambazar')).toBe(true);
    expect(back.pendingOf('flat-shyambazar')).toBe(l.pendingOf('flat-shyambazar'));
    expect(PropertyLedger.fromJSON('x').ownedList()).toEqual([]);
    expect(
      PropertyLedger.fromJSON({ version: 1, owned: ['bad', 7], pending: { bad: 'x' } }).ownedList(),
    ).toEqual([]);
  });

  it('sleeping runs to morning and crosses midnight only from the evening', () => {
    expect(sleepFrom(22)).toEqual({ hours: 8, newDay: true });
    expect(sleepFrom(2)).toEqual({ hours: 4, newDay: false });
    expect(sleepFrom(WAKE_HOUR).newDay).toBe(true);
  });
});

describe('quick travel', () => {
  it('charges by distance with a cap and cheaper metro', () => {
    expect(fareFor(500, 'landmark')).toBeGreaterThan(fareFor(100, 'landmark'));
    expect(fareFor(100000, 'landmark')).toBe(150);
    expect(fareFor(500, 'metro')).toBeLessThan(fareFor(500, 'landmark'));
    const q = quote({ x: 0, z: 0 }, [
      { id: 'b', kind: 'landmark', x: 500, z: 0, name: { bn: 'ব', en: 'B' } },
      { id: 'a', kind: 'metro', x: 50, z: 0, name: { bn: 'অ', en: 'A' } },
    ]);
    expect(q.map((d) => d.id)).toEqual(['a', 'b']);
  });

  it('is blocked in missions, when wanted, in sacred places', () => {
    const ok = { missionActive: false, wantedStars: 0, inSacredPlace: false, busy: false };
    expect(travelBlock(ok)).toBeNull();
    expect(travelBlock({ ...ok, missionActive: true })).not.toBeNull();
    expect(travelBlock({ ...ok, wantedStars: 2 })).not.toBeNull();
    expect(travelBlock({ ...ok, inSacredPlace: true })).not.toBeNull();
    expect(travelBlock({ ...ok, busy: true })?.en).toBeTruthy();
  });
});

describe('races', () => {
  it('has 5 races with ordered medal times', () => {
    expect(RACES).toHaveLength(5);
    for (const r of RACES) {
      const t = medalTimes(r);
      expect(t.gold).toBeLessThan(t.silver);
      expect(t.silver).toBeLessThan(t.bronze);
      expect(raceLength(r)).toBeGreaterThan(200);
      expect(medalFor(r, t.gold - 1)).toBe(3);
      expect(medalFor(r, (t.gold + t.silver) / 2)).toBe(2);
      expect(medalFor(r, t.bronze + 1)).toBe(0);
    }
  });

  it('pays each medal tier once', () => {
    expect(medalReward(0, 3)).toBe(MEDAL_REWARD[1] + MEDAL_REWARD[2] + MEDAL_REWARD[3]);
    expect(medalReward(2, 3)).toBe(MEDAL_REWARD[3]);
    expect(medalReward(3, 1)).toBe(0);
  });

  it('counts down, hits checkpoints in order and finishes', () => {
    const def = RACES[0]!;
    const run = new RaceRun(def);
    run.update(1, 0, 0, 0);
    expect(run.phase).toBe('countdown');
    run.update(2.5, 0, 0, 0);
    expect(run.phase).toBe('go');
    // skipping ahead does not count
    expect(run.update(1, def.points[2]!.x, def.points[2]!.z, 0)).toEqual([]);
    let finished = false;
    for (let i = 1; i < def.points.length; i++) {
      const p = def.points[i]!;
      for (const e of run.update(2, p.x, p.z, 0)) if (e.type === 'finish') finished = true;
    }
    expect(finished).toBe(true);
    expect(run.phase).toBe('finished');
    expect(run.ghost.samples.length).toBeGreaterThan(3);
  });

  it('keeps the best time and ghost, and survives a save round-trip', () => {
    const def = RACES[1]!;
    const book = new RaceBook();
    const g1 = [0, 0, 0, 1, 1, 1];
    const a = book.finish(def, 200, g1);
    expect(a.newBest).toBe(true);
    const fast = medalTimes(def).gold - 1;
    const b = book.finish(def, fast, [9, 9, 9]);
    expect(b.medal).toBe(3);
    expect(b.reward).toBeGreaterThan(0);
    const c = book.finish(def, 500, [5, 5, 5]);
    expect(c.newBest).toBe(false);
    expect(c.reward).toBe(0);
    expect(book.best(def.id)?.time).toBe(fast);
    expect(book.best(def.id)?.ghost).toEqual([9, 9, 9]);
    const back = RaceBook.fromJSON(JSON.parse(JSON.stringify(book.toJSON())));
    expect(back.best(def.id)?.time).toBe(fast);
    expect(back.medalOf(def.id)).toBe(3);
    expect(
      RaceBook.fromJSON({ version: 1, records: { x: {}, [def.id]: { time: -1 } } }).totalMedals(),
    ).toBe(0);
  });

  it('records and plays back a ghost path', () => {
    const rec = new GhostRecorder();
    for (let i = 0; i < 40; i++) rec.update(0.1, i, 0, 0);
    expect(rec.samples.length).toBeGreaterThan(20);
    const s = [0, 0, 0, 10, 0, Math.PI / 2];
    const mid = ghostAt(s, GHOST_STEP / 2)!;
    expect(mid.x).toBeCloseTo(5);
    expect(mid.done).toBe(false);
    expect(ghostAt(s, 99)!.done).toBe(true);
    expect(ghostAt([], 1)).toBeNull();
  });
});
