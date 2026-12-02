import { describe, expect, it } from 'vitest';
import { mulberry32 } from './common';
import { BASE_Y, BOARD, CarromLogic, TIME_LIMIT, TOTAL_POINTS } from './carromLogic';
import { ChaLogic, DURATION, judgePour, WIN_EARNINGS, type Customer } from './chaLogic';

const DT = 1 / 60;
function settle(g: CarromLogic, max = 20 * 60): void {
  let n = 0;
  while (g.phase === 'moving' && n++ < max) g.update(DT);
}

describe('carrom physics', () => {
  it('starts with a queen and eight coins around the centre', () => {
    const g = new CarromLogic();
    expect(g.coins).toHaveLength(9);
    expect(g.coins.filter((c) => c.kind === 'queen')).toHaveLength(1);
    expect(TOTAL_POINTS).toBe(11);
  });

  it('keeps every disc inside the board and eventually settles', () => {
    const g = new CarromLogic();
    g.setAim(-Math.PI / 2, 1);
    expect(g.flick()).toBe(true);
    let n = 0;
    while (g.phase === 'moving' && n++ < 3000) {
      g.update(DT);
      for (const d of [g.striker, ...g.coins]) {
        if (!d.alive) continue;
        expect(d.x).toBeGreaterThanOrEqual(0);
        expect(d.x).toBeLessThanOrEqual(BOARD);
        expect(d.y).toBeGreaterThanOrEqual(0);
        expect(d.y).toBeLessThanOrEqual(BOARD);
      }
    }
    expect(g.phase).not.toBe('moving');
  });

  it('a coin driven at a pocket is pocketed and scores', () => {
    const g = new CarromLogic();
    const coin = g.coins.find((c) => c.kind === 'white')!;
    coin.x = 60;
    coin.y = 60;
    coin.vx = -300;
    coin.vy = -300;
    g.striker.vx = 1; // start a shot so physics runs
    g.striker.vy = -1;
    g.moveStriker(190);
    // Mark as moving without moving the striker much
    (g as unknown as { phase: string }).phase = 'moving';
    settle(g);
    expect(coin.alive).toBe(false);
    expect(g.score).toBe(1);
  });

  it('conserves momentum direction in a head-on hit (striker pushes coin forward)', () => {
    const g = new CarromLogic();
    for (const c of g.coins) c.alive = false;
    const coin = g.coins[1]!;
    coin.alive = true;
    coin.x = g.striker.x;
    coin.y = g.striker.y - 60;
    g.setAim(-Math.PI / 2, 0.5);
    g.flick();
    for (let i = 0; i < 60; i++) g.update(DT);
    expect(coin.vy < 0 || coin.y < BASE_Y - 60).toBe(true);
  });

  it('pocketing the striker is a foul (-1, never below zero) and it resets', () => {
    const g = new CarromLogic();
    g.moveStriker(60);
    g.setAim(-Math.PI + 0.12, 1);
    // Shoot along the baseline region toward the left edge then up isn't guaranteed; force a foul.
    g.striker.x = 40;
    g.striker.y = 40;
    (g as unknown as { phase: string }).phase = 'moving';
    g.striker.vx = -400;
    g.striker.vy = -400;
    settle(g);
    expect(g.fouls).toBe(1);
    expect(g.score).toBe(0);
    expect(g.striker.alive).toBe(true);
    expect(g.striker.y).toBe(BASE_Y);
  });

  it('refuses to flick when the striker overlaps a coin', () => {
    const g = new CarromLogic();
    const c = g.coins[1]!;
    c.x = g.striker.x;
    c.y = g.striker.y;
    expect(g.placeBlocked()).toBe(true);
    expect(g.flick()).toBe(false);
  });

  it('ends when time runs out', () => {
    const g = new CarromLogic();
    for (let i = 0; i < (TIME_LIMIT + 2) * 60; i++) g.update(DT);
    expect(g.done).toBe(true);
    expect(g.summary().won).toBe(false);
  });

  it('is deterministic (no randomness) across identical shots', () => {
    const run = (): number => {
      const g = new CarromLogic();
      g.setAim(-1.4, 0.9);
      g.flick();
      settle(g);
      return g.coins.reduce((a, c) => a + c.x * 3 + c.y, 0);
    };
    expect(run()).toBe(run());
  });
});

describe('cha & phuchka rush', () => {
  const cust = (over: Partial<Customer>): Customer => ({
    id: 1,
    kind: 'cha',
    patience: 20,
    maxPatience: 20,
    target: 0.7,
    order: ['tok', 'jhal', 'mishti'],
    served: 0,
    filled: false,
    mistakes: 0,
    ...over,
  });

  it('judges pours', () => {
    expect(judgePour(0.7, 0.7)).toBe('perfect');
    expect(judgePour(0.8, 0.7)).toBe('ok');
    expect(judgePour(0.3, 0.7)).toBe('bad');
    expect(judgePour(1.1, 0.7)).toBe('bad');
  });

  it('serves a cha: hold, release on the line, get paid with a combo', () => {
    const g = new ChaLogic(mulberry32(1));
    g.queue = [cust({ target: 0.5 }), cust({ id: 2, target: 0.5 })];
    g.key('Space', true);
    for (let i = 0; i < 60; i++) g.update(DT); // 1 s at 0.5/s = 0.5
    g.key('Space', false);
    expect(g.servedCount).toBe(1);
    expect(g.earnings).toBe(15);
    expect(g.combo).toBe(1);
    // second perfect cup earns the x1.25 multiplier
    g.key('Space', true);
    for (let i = 0; i < 60; i++) g.update(DT);
    g.key('Space', false);
    expect(g.earnings).toBe(15 + Math.round(15 * 1.25));
  });

  it('overflow spills and breaks the combo', () => {
    const g = new ChaLogic(mulberry32(1));
    g.queue = [cust({})];
    g.combo = 3;
    g.key('Space', true);
    for (let i = 0; i < 200; i++) g.update(DT);
    expect(g.combo).toBe(0);
    expect(g.lost).toBeGreaterThanOrEqual(1);
    expect(g.earnings).toBe(0);
  });

  it('phuchka needs filling before water and the right water', () => {
    const g = new ChaLogic(mulberry32(1));
    g.queue = [cust({ kind: 'phuchka', order: ['tok', 'jhal'] })];
    g.water('tok'); // no filling first: mistake
    expect(g.queue[0]!.mistakes).toBe(1);
    g.fill();
    g.water('jhal'); // wrong water
    expect(g.queue[0]!.mistakes).toBe(2);
    g.fill();
    g.water('tok');
    g.fill();
    g.water('jhal');
    expect(g.servedCount).toBe(1);
    expect(g.earnings).toBe(12); // 6 x 2, no clean-service tip
  });

  it('impatient customers leave', () => {
    const g = new ChaLogic(mulberry32(2));
    g.queue = [cust({ patience: 0.5 })];
    for (let i = 0; i < 90; i++) g.update(DT);
    expect(g.lost).toBeGreaterThanOrEqual(1);
  });

  it('a competent bot clears the target; an idle player does not', () => {
    const bot = new ChaLogic(mulberry32(7));
    const idle = new ChaLogic(mulberry32(7));
    let n = 0;
    while (!bot.done && n++ < 100000) {
      const f = bot.front;
      if (f?.kind === 'cha') {
        if (!bot.pouring && bot.level === 0) bot.key('Space', true);
        if (bot.pouring && bot.level >= f.target) bot.key('Space', false);
      } else if (f) {
        if (!f.filled) bot.fill();
        else bot.water(f.order[f.served]!);
      }
      bot.update(DT);
    }
    for (let i = 0; i < (DURATION + 1) * 60; i++) idle.update(DT);
    expect(bot.won).toBe(true);
    expect(bot.earnings).toBeGreaterThan(WIN_EARNINGS);
    expect(idle.won).toBe(false);
    expect(bot.done).toBe(true);
  });
});
