import { describe, expect, it } from 'vitest';
import { mulberry32 } from './common';
import { HaggleLogic, ITEMS, MAX_ROUNDS, PERSONALITIES } from './haggleLogic';
import { BusLogic, fareFor, LAST_STOP, noteFor, STOPS } from './busLogic';
import { grabQuality, HilsaLogic, roundPoints, ROUNDS, WIN_SCORE } from './hilsaLogic';

const DT = 1 / 60;

describe('haggling', () => {
  const mk = (p = 0) => new HaggleLogic(mulberry32(1), PERSONALITIES[p], ITEMS[0]);

  it('budget always covers the reserve price so a deal is possible', () => {
    for (const p of PERSONALITIES)
      for (const it of ITEMS) {
        const g = new HaggleLogic(mulberry32(2), p, it);
        expect(g.budget).toBeGreaterThanOrEqual(g.reserve);
        expect(g.startAsk).toBeGreaterThan(g.budget);
      }
  });

  it('accepts an offer at or above the reserve at the offered price', () => {
    const g = mk();
    g.offer(g.reserve);
    expect(g.won).toBe(true);
    expect(g.price).toBe(g.reserve);
    expect(g.savings).toBe(g.startAsk - g.reserve);
  });

  it('counter-offers fall each round but never below the reserve', () => {
    const g = mk(0);
    let prev = g.ask;
    for (let i = 0; i < 4 && !g.done; i++) {
      g.offer(g.reserve - 15 - i * 0);
      if (g.done) break;
      expect(g.ask).toBeLessThanOrEqual(prev);
      expect(g.ask).toBeGreaterThan(g.reserve - 1);
      prev = g.ask;
    }
  });

  it('a lowball drains patience harder and the seller can walk away', () => {
    const polite = mk(2);
    const rude = mk(2);
    polite.offer(polite.reserve - 5);
    rude.offer(20);
    expect(rude.patience).toBeLessThan(polite.patience);
    for (let i = 0; i < 6 && !rude.done; i++) rude.offer(20 + i * 5);
    expect(rude.phase).toBe('walked');
    expect(rude.walker).toBe('seller');
    expect(rude.summary().won).toBe(false);
  });

  it('cannot accept an ask above the budget; can accept once it falls', () => {
    const g = mk(0);
    expect(g.acceptAsk()).toBe(false);
    for (let i = 0; i < MAX_ROUNDS && g.ask > g.budget && !g.done; i++) g.offer(g.reserve - 10);
    if (!g.done && g.ask <= g.budget) expect(g.acceptAsk()).toBe(true);
  });

  it('walking away ends the game as a loss with no reward', () => {
    const g = mk();
    g.walkAway();
    expect(g.done).toBe(true);
    expect(g.summary()).toMatchObject({ won: false, reward: 0 });
  });

  it('a patient bargainer wins against every personality with a bonus when well under budget', () => {
    for (let pi = 0; pi < PERSONALITIES.length; pi++) {
      const g = mk(pi);
      let offer = Math.round((g.item.value * 0.8) / 5) * 5;
      for (let i = 0; i < MAX_ROUNDS && !g.done; i++) {
        g.offer(offer);
        offer += 5;
      }
      expect(g.won).toBe(true);
      expect(g.summary().reward).toBeLessThanOrEqual(115);
      expect(g.summary().reward).toBeGreaterThan(0);
    }
  });
});

describe('bus conductor', () => {
  it('fares grow with the stages travelled', () => {
    expect(fareFor(0, 1)).toBe(6);
    expect(fareFor(0, 3)).toBe(10);
    expect(fareFor(2, 7)).toBe(14);
  });

  it('notes always cover the fare', () => {
    const r = mulberry32(3);
    for (let f = 6; f <= 18; f += 2) expect(noteFor(f, r)).toBeGreaterThanOrEqual(f);
  });

  it('is deterministic for a seed', () => {
    const a = new BusLogic(mulberry32(5));
    const b = new BusLogic(mulberry32(5));
    expect(a.totalPassengers).toBe(b.totalPassengers);
    expect(a.riders.map((p) => p.to)).toEqual(b.riders.map((p) => p.to));
  });

  /** Plays every passenger perfectly and shouts each stop. */
  function drive(skill: 'perfect' | 'none'): BusLogic {
    const g = new BusLogic(mulberry32(8));
    let n = 0;
    while (!g.done && n++ < 100000) {
      if (skill === 'perfect') {
        if (g.canShout) g.shout();
        const p = g.payer;
        if (p) {
          g.clearChange();
          let change = p.note - p.fare;
          for (const d of [10, 5, 2, 1]) {
            while (change >= d) {
              g.addChange(d);
              change -= d;
            }
          }
          g.giveChange();
        }
      }
      g.update(DT);
    }
    return g;
  }

  it('wrong change is rejected and costs points, right change scores', () => {
    const g = new BusLogic(mulberry32(8));
    for (let i = 0; i < 60; i++) g.update(DT);
    const p = g.payer!;
    expect(p).toBeDefined();
    g.addChange(p.note - p.fare + 1);
    expect(g.giveChange()).toBe('wrong');
    expect(g.wrong).toBe(1);
    expect(g.score).toBe(-3);
    g.addChange(p.note - p.fare);
    expect(g.giveChange()).toBe('ok');
    expect(g.served).toBe(1);
  });

  it('shouting only works in the window before a stop', () => {
    const g = new BusLogic(mulberry32(8));
    expect(g.shout()).toBe(false);
    let n = 0;
    while (!g.canShout && n++ < 2000) g.update(DT);
    expect(g.shout()).toBe(true);
    expect(g.shout()).toBe(false);
    expect(g.called.size).toBe(1);
  });

  it('perfect play wins and ignoring passengers loses', () => {
    const good = drive('perfect');
    const bad = drive('none');
    expect(good.done).toBe(true);
    expect(good.won).toBe(true);
    expect(good.missed).toBe(0);
    expect(bad.won).toBe(false);
    expect(bad.missed).toBeGreaterThan(0);
    expect(good.summary().reward).toBeLessThanOrEqual(160);
  });

  it('has a named, bilingual route', () => {
    expect(STOPS).toHaveLength(LAST_STOP + 1);
    for (const s of STOPS) {
      expect(s.bn).not.toBe('');
      expect(s.en).not.toBe('');
    }
  });
});

describe('hilsa market', () => {
  it('quicker grabs give better quality; false starts hurt', () => {
    expect(grabQuality(0.1, 0)).toBeGreaterThan(grabQuality(0.5, 0));
    expect(grabQuality(0.1, 2)).toBeLessThan(grabQuality(0.1, 0));
    expect(grabQuality(5, 0)).toBe(0);
  });

  it('scores closeness plus grab quality', () => {
    expect(roundPoints(1000, 1000, 1)).toBe(100);
    expect(roundPoints(1000, 1200, 0)).toBe(40);
    expect(roundPoints(1000, 2000, 0)).toBe(0);
  });

  function play(skill: 'good' | 'idle', seed = 3): HilsaLogic {
    const g = new HilsaLogic(mulberry32(seed));
    let n = 0;
    while (!g.done && n++ < 200000) {
      if (skill === 'good') {
        if (g.phase === 'cue' && g.t > 0.15) g.grab();
        if (g.phase === 'guess') {
          const avg = g.hint.reduce((a, b) => a + b, 0) / g.hint.length;
          g.setGuess(avg);
          g.confirm();
        }
      } else if (g.phase === 'guess') g.confirm();
      g.update(DT);
    }
    return g;
  }

  it('plays six rounds and a sharp player wins', () => {
    const g = play('good');
    expect(g.results).toHaveLength(ROUNDS);
    expect(g.score).toBeGreaterThanOrEqual(WIN_SCORE);
    expect(g.won).toBe(true);
  });

  it('an idle player (default guess, no grabs) loses', () => {
    const g = play('idle');
    expect(g.results).toHaveLength(ROUNDS);
    expect(g.won).toBe(false);
  });

  it('early presses add false starts and delay the cue', () => {
    const g = new HilsaLogic(mulberry32(1));
    g.grab();
    expect(g.falseStarts).toBe(1);
  });

  it('is deterministic for a seed', () => {
    expect(play('good', 9).score).toBe(play('good', 9).score);
  });
});
