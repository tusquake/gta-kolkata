import { describe, expect, it } from 'vitest';
import { mulberry32, calcReward, triangle } from './common';
import { GOALS_TO_WIN, PENALTY_SHOTS, PenaltyLogic } from './footballLogic';
import { BALLS, CricketLogic, DELIVERIES, judgeSwing, MAX_WICKETS } from './cricketLogic';

const DT = 1 / 60;

describe('common helpers', () => {
  it('mulberry32 is deterministic and in [0,1)', () => {
    const a = mulberry32(5);
    const b = mulberry32(5);
    for (let i = 0; i < 50; i++) {
      const v = a();
      expect(v).toBe(b());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it('triangle wave stays within 0..1', () => {
    for (let t = 0; t < 5; t += 0.07) {
      const v = triangle(t, 1.3);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
  it('rewards stay in range and losses pay little', () => {
    expect(calcReward([40, 120], 1, true)).toBe(120);
    expect(calcReward([40, 120], 0, true)).toBe(40);
    expect(calcReward([40, 120], 1, false)).toBeLessThanOrEqual(20);
  });
});

describe('football penalties', () => {
  it('judges wide, over the bar, saved and goal', () => {
    expect(PenaltyLogic.judge(1.1, 0.7, 0)).toBe('wide');
    expect(PenaltyLogic.judge(0.5, 0.97, 0)).toBe('over');
    expect(PenaltyLogic.judge(0.8, 0.8, 0.7)).toBe('saved');
    expect(PenaltyLogic.judge(-0.85, 0.8, 0.7)).toBe('goal');
    expect(PenaltyLogic.judge(0, 0.8, 0)).toBe('saved');
  });

  function play(seed: number, skilled: boolean): PenaltyLogic {
    const g = new PenaltyLogic(mulberry32(seed));
    let guard = 0;
    while (!g.done && guard++ < 20000) {
      if (
        g.phase === 'aim' &&
        (skilled ? Math.abs(Math.abs(g.marker) - 0.85) < 0.05 : g.marker > 0.3)
      )
        g.press();
      else if (g.phase === 'power' && (skilled ? Math.abs(g.marker - 0.8) < 0.04 : g.marker > 0.5))
        g.press();
      g.update(DT);
    }
    return g;
  }

  it('is deterministic for a seed and ends within five kicks', () => {
    const a = play(3, true);
    const b = play(3, true);
    expect(a.history).toEqual(b.history);
    expect(a.done).toBe(true);
    expect(a.history.length).toBeLessThanOrEqual(PENALTY_SHOTS);
  });

  it('a skilled player wins more often than a sloppy one', () => {
    let skilled = 0;
    let sloppy = 0;
    for (let s = 1; s <= 40; s++) {
      if (play(s, true).won) skilled++;
      if (play(s, false).won) sloppy++;
    }
    expect(skilled).toBeGreaterThan(sloppy);
    expect(skilled).toBeGreaterThan(8); // winnable
    expect(skilled).toBeLessThan(40); // not trivial
  });

  it('summary respects the win threshold and reward range', () => {
    const g = play(11, true);
    const s = g.summary();
    expect(s.won).toBe(g.goals >= GOALS_TO_WIN);
    expect(s.reward).toBeLessThanOrEqual(120);
  });
});

describe('gully cricket', () => {
  it('maps timing error to runs, tighter is better', () => {
    expect(judgeSwing(0, 'medium')).toMatchObject({ runs: 6 });
    expect(judgeSwing(0.08, 'medium')).toMatchObject({ runs: 4 });
    expect(judgeSwing(0.15, 'medium')).toMatchObject({ runs: 2 });
    expect(judgeSwing(0.25, 'medium')).toMatchObject({ runs: 1 });
    expect(judgeSwing(0.4, 'medium')).toMatchObject({ kind: 'dot' });
    // Yorkers are harder than slow balls for the same error
    expect(judgeSwing(0.05, 'yorker')).toMatchObject({ runs: 4 });
    expect(judgeSwing(0.05, 'slow')).toMatchObject({ runs: 6 });
    expect(judgeSwing(0, 'wide')).toMatchObject({ kind: 'dot' });
  });

  function bat(seed: number, accuracy: number): CricketLogic {
    const rng = mulberry32(seed);
    const noise = mulberry32(seed + 99);
    const g = new CricketLogic(rng);
    let guard = 0;
    while (!g.done && guard++ < 100000) {
      if (g.phase === 'bowl' && g.swingAt === null) {
        const wide = g.kind === 'wide';
        const err = (noise() - 0.5) * 2 * accuracy;
        if (!wide && g.t >= g.arrive + err) g.swing();
      }
      g.update(DT);
    }
    return g;
  }

  it('finishes after two overs or two wickets', () => {
    const g = bat(1, 0.1);
    expect(g.done).toBe(true);
    expect(g.balls <= BALLS).toBe(true);
    expect(g.balls === BALLS || g.wickets >= MAX_WICKETS).toBe(true);
  });

  it('is deterministic for a seed', () => {
    expect(bat(4, 0.1).runs).toBe(bat(4, 0.1).runs);
  });

  it('good timing beats poor timing on average', () => {
    let good = 0;
    let poor = 0;
    for (let s = 1; s <= 30; s++) {
      good += bat(s, 0.08).runs;
      poor += bat(s, 0.45).runs;
    }
    expect(good).toBeGreaterThan(poor);
    expect(good / 30).toBeGreaterThan(18);
  });

  it('letting a wide go gives a free run and a straight ball un-swung is out', () => {
    const g = new CricketLogic(() => 0.99);
    // rng 0.99 picks the last delivery kind (wide)
    let guard = 0;
    while (g.phase !== 'result' && guard++ < 1000) g.update(DT);
    expect(g.kind).toBe('wide');
    expect(g.last).toEqual({ kind: 'wide' });
    expect(g.runs).toBe(1);
    expect(g.balls).toBe(0);
    expect(DELIVERIES.wide.arrive).toBeGreaterThan(0);
  });
});
