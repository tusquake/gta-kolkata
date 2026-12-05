import { describe, expect, it } from 'vitest';
import { LoginStreak, daysBetween, localDay, streakReward } from './loginStreak';
import { Postcards, PICKUP_RADIUS } from './postcards';
import { POSTCARD_POSITIONS, POSTCARD_REWARDS } from './postcardData';
import { Reputation, STREETS_ZONE, tierOf, zoneAt } from './reputation';
import { SKILL_THRESHOLDS, Skills, skillLevel } from './skills';
import { Stats, formatDistance, formatPlayTime } from './stats';
import {
  MAX_LEVEL,
  PERKS,
  XpState,
  bonusesAt,
  levelForXp,
  missionXp,
  xpCost,
  xpForLevel,
} from './xp';
import type { KV } from './store';

function memory(): KV & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

describe('xp and levels', () => {
  it('has 30 levels with rising costs', () => {
    expect(MAX_LEVEL).toBe(30);
    expect(xpForLevel(1)).toBe(0);
    for (let l = 1; l < 29; l++) expect(xpCost(l + 1)).toBeGreaterThan(xpCost(l));
    expect(levelForXp(xpForLevel(30))).toBe(30);
    expect(levelForXp(xpForLevel(30) + 99999)).toBe(30);
    expect(levelForXp(xpForLevel(7) - 1)).toBe(6);
  });

  it('levels up, reports perks and persists', () => {
    const kv = memory();
    const xp = new XpState(kv);
    let last = 0;
    xp.onGain((g) => (last = g.levelUps.length));
    const g = xp.add(xpCost(1) + xpCost(2) + xpCost(3), 'mission');
    expect(xp.level).toBe(4);
    expect(g.levelUps).toEqual([2, 3, 4]);
    expect(g.perks.map((p) => p.level)).toEqual([3]);
    expect(last).toBe(3);
    expect(new XpState(kv).xp).toBe(xp.xp);
    expect(xp.into).toBe(0);
    expect(xp.fraction).toBe(0);
  });

  it('ignores junk amounts and survives corrupt storage', () => {
    const kv = memory();
    kv.setItem('gta-kolkata:xp', '{{{');
    const xp = new XpState(kv);
    xp.add(Number.NaN);
    xp.add(-50);
    expect(xp.xp).toBe(0);
  });

  it('perks add up by kind', () => {
    expect(bonusesAt(1)).toEqual({ staminaSaving: 0, garageDiscount: 0, taxiTips: 0 });
    const b = bonusesAt(30);
    expect(b.staminaSaving).toBeCloseTo(
      PERKS.filter((p) => p.kind === 'stamina').reduce((a, p) => a + p.amount, 0),
    );
    expect(b.garageDiscount).toBeGreaterThan(0.2);
    expect(missionXp(0)).toBeLessThan(missionXp(2000));
  });
});

describe('reputation', () => {
  it('tiers, clamping and effects', () => {
    const r = new Reputation(memory());
    expect(r.priceFactor('a')).toBe(1);
    r.add('a', 500);
    expect(r.get('a')).toBe(100);
    expect(r.priceFactor('a')).toBeCloseTo(0.9);
    expect(r.tier('a')).toBe('beloved');
    expect(r.greeting('a', 0)?.en).toBeTruthy();
    r.add('b', -500);
    expect(r.priceFactor('b')).toBeCloseTo(1.1);
    expect(r.policeHint('b')).not.toBeNull();
    expect(r.greeting('c')).toBeNull();
    expect(tierOf(0)).toBe('neutral');
  });

  it('deeds raise and crimes lower, with a cap per crime', () => {
    const r = new Reputation(memory());
    r.goodDeed('z', 'mission');
    expect(r.get('z')).toBe(8);
    r.crime('z', 4);
    expect(r.get('z')).toBe(6);
    r.crime('z', 1000);
    expect(r.get('z')).toBe(-2);
  });

  it('persists and finds the nearest zone', () => {
    const kv = memory();
    const r = new Reputation(kv);
    r.add('q', 20);
    r.flush();
    expect(new Reputation(kv).get('q')).toBe(20);
    const sites = [
      { id: 'a', x: 0, z: 0 },
      { id: 'b', x: 100, z: 0 },
    ];
    expect(zoneAt(sites, 80, 10)).toBe('b');
    expect(zoneAt(sites, 1000, 1000)).toBe(STREETS_ZONE);
  });
});

describe('daily login streak', () => {
  const at = (s: string) => () => new Date(`${s}T12:00:00`);
  it('counts consecutive days, once per day', () => {
    const kv = memory();
    const a = new LoginStreak(at('2026-03-01'), kv);
    const r1 = a.claim();
    expect(r1.kind === 'claimed' && r1.streak).toBe(1);
    expect(a.claim().kind).toBe('already');
    const b = new LoginStreak(at('2026-03-02'), kv);
    const r2 = b.claim();
    expect(r2.kind === 'claimed' && r2.streak).toBe(2);
    expect(r2.kind === 'claimed' && r2.reward.money).toBeGreaterThan(streakReward(1).money);
  });

  it('resets after a missed day but remembers the best', () => {
    const kv = memory();
    for (const d of ['2026-03-01', '2026-03-02', '2026-03-03']) new LoginStreak(at(d), kv).claim();
    const late = new LoginStreak(at('2026-03-05'), kv);
    expect(late.current()).toBe(0);
    const r = late.claim();
    expect(r.kind === 'claimed' && r.streak).toBe(1);
    expect(r.kind === 'claimed' && r.resetFrom).toBe(3);
    expect(late.best).toBe(3);
  });

  it('handles month ends, leap days, DST and bad dates', () => {
    expect(daysBetween('2026-02-28', '2026-03-01')).toBe(1);
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2);
    expect(daysBetween('2026-03-28', '2026-03-29')).toBe(1);
    expect(daysBetween('x', '2026-03-29')).toBeNaN();
    expect(localDay(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    const kv = memory();
    new LoginStreak(at('2026-01-31'), kv).claim();
    expect(new LoginStreak(at('2026-02-01'), kv).claim()).toMatchObject({ streak: 2 });
  });

  it('climbs for a week then cycles; a clock set back restarts', () => {
    const money = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => streakReward(n).money);
    expect(money[6]).toBeGreaterThan(money[5]!);
    expect(money[7]).toBe(money[0]);
    const kv = memory();
    new LoginStreak(at('2026-03-10'), kv).claim();
    const back = new LoginStreak(at('2026-03-08'), kv);
    expect(back.claim()).toMatchObject({ kind: 'claimed', streak: 1 });
  });
});

describe('stats', () => {
  it('accumulates, tracks money and persists', () => {
    const kv = memory();
    const s = new Stats(kv);
    s.trackMoney(100);
    s.trackMoney(160);
    s.trackMoney(130);
    expect(s.get('moneyEarned')).toBe(60);
    expect(s.get('moneySpent')).toBe(30);
    s.add('fights', 2);
    s.add('fights', -5);
    s.max('bestStreak', 4);
    s.max('bestStreak', 2);
    s.tick(10);
    const s2 = new Stats(kv);
    expect(s2.get('fights')).toBe(2);
    expect(s2.get('bestStreak')).toBe(4);
    s2.resetMoneyBaseline(5000);
    s2.trackMoney(5000);
    expect(s2.get('moneyEarned')).toBe(60);
  });

  it('formats', () => {
    expect(formatDistance(420)).toBe('420 m');
    expect(formatDistance(2500)).toBe('2.5 km');
    expect(formatPlayTime(75)).toBe('1m 15s');
    expect(formatPlayTime(3725)).toBe('1h 02m');
  });
});

describe('skills', () => {
  it('levels 1-5 by use with bonuses and persistence', () => {
    const kv = memory();
    const sk = new Skills(kv);
    expect(sk.drivingBonus).toBe(0);
    let said = '';
    sk.onLevelUp((id, l) => (said = `${id}${l}`));
    sk.use('driving', SKILL_THRESHOLDS[4]!);
    expect(sk.level('driving')).toBe(5);
    expect(sk.drivingBonus).toBeCloseTo(0.2);
    expect(said).toBe('driving5');
    sk.use('strength', 100);
    expect(sk.strengthBonus).toBeCloseTo(0.08);
    sk.use('stamina', Number.NaN);
    expect(sk.staminaBonus).toBe(0);
    sk.flush();
    expect(new Skills(kv).level('driving')).toBe(5);
    expect(skillLevel(99)).toBe(1);
    expect(sk.fraction('driving')).toBe(1);
  });
});

describe('postcards', () => {
  it('has fifty unique positions and the 10/25/50 rewards', () => {
    expect(POSTCARD_POSITIONS).toHaveLength(50);
    expect(new Set(POSTCARD_POSITIONS.map((p) => p.join(','))).size).toBe(50);
    expect(POSTCARD_REWARDS.map((r) => r.at)).toEqual([10, 25, 50]);
  });

  it('picks up by walking over, pays milestones once, persists', () => {
    const kv = memory();
    const pc = new Postcards(kv);
    expect(pc.update(0, 0)).toBeNull();
    let paid = 0;
    for (let i = 0; i < 25; i++) {
      const [x, z] = POSTCARD_POSITIONS[i]!;
      const hit = pc.update(x + PICKUP_RADIUS - 0.1, z);
      expect(hit?.index).toBe(i);
      if (hit?.reward) paid++;
      expect(pc.update(x, z)?.index === i).toBe(false); // never twice
    }
    expect(paid).toBe(2);
    expect(pc.count).toBe(25);
    const again = new Postcards(kv);
    expect(again.count).toBe(25);
    expect(again.remaining()).toHaveLength(25);
  });
});

describe('driving assist', () => {
  it('keeps more steering lock at speed and turns the wheel faster', async () => {
    const { computeDrive } = await import('../vehicles/driveModel');
    const { ALL_SPECS } = await import('../vehicles/vehicleSpecs');
    const spec = Object.values(ALL_SPECS)[0]!;
    const base = { throttle: 1, steer: 1, handbrake: false };
    const plain = computeDrive(spec, base, spec.maxSpeed * 0.8, 0, 1);
    const helped = computeDrive(spec, { ...base, assist: 0.2 }, spec.maxSpeed * 0.8, 0, 1);
    expect(helped.steer).toBeGreaterThan(plain.steer);
    const slow = computeDrive(spec, base, 0, 0, 0.01);
    const slowHelped = computeDrive(spec, { ...base, assist: 0.2 }, 0, 0, 0.01);
    expect(slowHelped.steer).toBeGreaterThan(slow.steer);
  });
});
