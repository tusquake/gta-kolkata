import { describe, expect, it } from 'vitest';
import {
  BASE_POINTS,
  LOOP_BONUS,
  MAX_REWARD,
  PUJA_NIGHT_SECONDS,
  PujaNight,
  STREAK_WINDOW,
  canStartPujaNight,
  formatClock,
  isNightHour,
  multiplierFor,
  rupeesFor,
} from './pujaNight';
import { PANDAL_SITES } from '../world/pandalSites';

const sites = [0, 1, 2, 3, 4, 5].map((i) => ({ id: `p${i}`, x: i * 100, z: 0 }));

describe('helpers', () => {
  it('knows night', () => {
    expect(isNightHour(20)).toBe(true);
    expect(isNightHour(2)).toBe(true);
    expect(isNightHour(12)).toBe(false);
    expect(isNightHour(18.4)).toBe(false);
    expect(isNightHour(28)).toBe(true);
  });

  it('can only start at night, in the Puja district', () => {
    const a = { x: 115, z: 140 };
    expect(canStartPujaNight(21, { x: 120, z: 145 }, a)).toBe(true);
    expect(canStartPujaNight(13, { x: 120, z: 145 }, a)).toBe(false);
    expect(canStartPujaNight(21, { x: 300, z: 145 }, a)).toBe(false);
  });

  it('multiplier climbs to 3 and stops', () => {
    expect([1, 2, 3, 4, 5, 9].map(multiplierFor)).toEqual([1, 1.5, 2, 2.5, 3, 3]);
  });

  it('rupees equal the score, capped and never negative', () => {
    expect(rupeesFor(850)).toBe(850);
    expect(rupeesFor(1e9)).toBe(MAX_REWARD);
    expect(rupeesFor(-5)).toBe(0);
  });

  it('formats the clock', () => {
    expect(formatClock(240)).toBe('4:00');
    expect(formatClock(59.2)).toBe('1:00');
    expect(formatClock(-3)).toBe('0:00');
  });

  it('uses real pandal sites', () => {
    const ev = new PujaNight(PANDAL_SITES);
    expect(ev.loopProgress.total).toBe(Math.min(5, PANDAL_SITES.length));
  });
});

describe('PujaNight', () => {
  it('is idle until started, and runs for four minutes', () => {
    const ev = new PujaNight(sites);
    expect(ev.phase).toBe('idle');
    expect(ev.visitAt(0, 0)).toBeNull();
    expect(ev.update(10)).toBe(false);
    expect(ev.start()).toBe(true);
    expect(ev.start()).toBe(false); // already running
    expect(ev.timeLeft).toBe(PUJA_NIGHT_SECONDS);
    expect(ev.update(PUJA_NIGHT_SECONDS - 1)).toBe(false);
    expect(ev.update(2)).toBe(true);
    expect(ev.timeLeft).toBe(0);
  });

  it('cannot start with no pandals', () => {
    expect(new PujaNight([]).start()).toBe(false);
  });

  it('scores a pandal once, only inside the radius', () => {
    const ev = new PujaNight(sites);
    ev.start();
    expect(ev.visitAt(50, 0)).toBeNull();
    const r = ev.visitAt(102, 3)!;
    expect(r.site.id).toBe('p1');
    expect(r.points).toBe(BASE_POINTS);
    expect(ev.visitAt(102, 3)).toBeNull(); // still standing there: no double count
    expect(ev.score).toBe(BASE_POINTS);
    expect(ev.visits).toBe(1);
  });

  it('builds a streak for quick visits and resets it after a pause', () => {
    const ev = new PujaNight(sites);
    ev.start();
    expect(ev.visitAt(0, 0)!.multiplier).toBe(1);
    ev.update(20);
    expect(ev.visitAt(100, 0)!.points).toBe(150);
    ev.update(20);
    expect(ev.visitAt(200, 0)!.points).toBe(200);
    ev.update(STREAK_WINDOW + 5);
    const r = ev.visitAt(300, 0)!;
    expect(r.multiplier).toBe(1);
    expect(r.points).toBe(BASE_POINTS);
  });

  it('awards the loop bonus after the loop size and lets pandals count again', () => {
    const ev = new PujaNight(sites, 240, 3);
    ev.start();
    ev.visitAt(0, 0);
    ev.visitAt(100, 0);
    const third = ev.visitAt(200, 0)!;
    expect(third.loopCompleted).toBe(true);
    expect(third.points).toBe(Math.round(BASE_POINTS * 2) + LOOP_BONUS);
    expect(ev.loops).toBe(1);
    expect(ev.loopProgress.done).toBe(0);
    expect(ev.visitAt(200, 0)).toBeNull(); // the one you are standing in does not repeat at once
    expect(ev.visitAt(0, 0)).not.toBeNull(); // others count again in the new loop
  });

  it('points to the nearest unvisited pandal', () => {
    const ev = new PujaNight(sites);
    ev.start();
    expect(ev.nearestTarget(10, 0)!.site.id).toBe('p0');
    ev.visitAt(0, 0);
    expect(ev.nearestTarget(10, 0)!.site.id).toBe('p1');
  });

  it('finish gives the reward, and reset allows another go', () => {
    const ev = new PujaNight(sites);
    ev.start();
    ev.visitAt(0, 0);
    const res = ev.finish();
    expect(res).toEqual({ score: 100, visits: 1, loops: 0, rupees: 100 });
    expect(ev.phase).toBe('finished');
    expect(ev.update(5)).toBe(false);
    expect(ev.visitAt(100, 0)).toBeNull();
    ev.reset();
    expect(ev.start()).toBe(true);
    expect(ev.score).toBe(0);
  });
});
