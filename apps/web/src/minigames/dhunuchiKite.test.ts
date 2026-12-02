import { describe, expect, it } from 'vitest';
import { mulberry32 } from './common';
import {
  bpmAt,
  BPM_END,
  BPM_START,
  CHART_LENGTH,
  DhunuchiLogic,
  GOOD_WIN,
  LANES,
  PERFECT_WIN,
  WIN_ACCURACY,
} from './dhunuchiLogic';
import {
  CUTS_TO_WIN,
  distPointSegment,
  DURATION,
  KiteLogic,
  RIVALS,
  STRING_MAX,
} from './kiteLogic';

const DT = 1 / 60;

describe('dhunuchi rhythm', () => {
  it('tempo ramps up from start to end', () => {
    expect(bpmAt(0)).toBe(BPM_START);
    expect(bpmAt(CHART_LENGTH)).toBe(BPM_END);
    expect(bpmAt(20)).toBeLessThan(bpmAt(30));
  });

  it('beats get closer together as the tempo rises and notes are in range', () => {
    const g = new DhunuchiLogic(mulberry32(1));
    const gaps = g.beats.slice(1).map((b, i) => b - g.beats[i]!);
    expect(gaps[0]!).toBeGreaterThan(gaps[gaps.length - 1]!);
    expect(g.notes.length).toBeGreaterThan(60);
    for (const n of g.notes) {
      expect(n.lane).toBeGreaterThanOrEqual(0);
      expect(n.lane).toBeLessThan(LANES);
    }
  });

  it('is deterministic for a seed', () => {
    const a = new DhunuchiLogic(mulberry32(4));
    const b = new DhunuchiLogic(mulberry32(4));
    expect(a.notes).toEqual(b.notes);
  });

  it('judges by timing offset', () => {
    const g = new DhunuchiLogic(mulberry32(1));
    const n = g.notes[0]!;
    g.clock = n.time + PERFECT_WIN * 0.5;
    expect(g.press(n.lane)).toBe('perfect');
    const n2 = g.notes[1]!;
    g.clock = n2.time - (PERFECT_WIN + GOOD_WIN) / 2;
    expect(g.press(n2.lane)).toBe('good');
    expect(g.combo).toBe(2);
    expect(g.press(n2.lane)).toBeNull(); // already hit
  });

  it('un-pressed notes become misses and break the combo', () => {
    const g = new DhunuchiLogic(mulberry32(1));
    g.combo = 5;
    for (let i = 0; i < 4 * 60; i++) g.update(DT);
    expect(g.missed).toBeGreaterThan(0);
    expect(g.combo).toBe(0);
  });

  it('onBeat fires once per beat with rising tempo and can unsubscribe', () => {
    const g = new DhunuchiLogic(mulberry32(2));
    const seen: Array<{ index: number; bpm: number }> = [];
    const off = g.onBeat((b) => seen.push(b));
    for (let i = 0; i < 30 * 60; i++) g.update(DT);
    off();
    const count = seen.length;
    for (let i = 0; i < 10 * 60; i++) g.update(DT);
    expect(seen.length).toBe(count);
    expect(count).toBeGreaterThan(30);
    expect(seen.map((s) => s.index)).toEqual(seen.map((_, i) => i));
    expect(seen[seen.length - 1]!.bpm).toBeGreaterThan(seen[0]!.bpm);
  });

  function play(error: number): DhunuchiLogic {
    const g = new DhunuchiLogic(mulberry32(6));
    let n = 0;
    while (!g.done && n++ < 100000) {
      for (const note of g.notes) {
        if (!note.result && g.clock >= note.time + error) g.press(note.lane);
      }
      g.update(DT);
    }
    return g;
  }

  it('on-beat play wins; very late play loses', () => {
    const good = play(0.02);
    expect(good.won).toBe(true);
    expect(good.accuracy).toBeGreaterThan(0.95);
    const late = play(0.16);
    expect(late.accuracy).toBeLessThan(WIN_ACCURACY);
    expect(good.summary().reward).toBeLessThanOrEqual(150);
  });
});

describe('kite flying', () => {
  it('computes point-segment distance', () => {
    expect(distPointSegment(5, 3, 0, 0, 10, 0)).toBe(3);
    expect(distPointSegment(-4, 3, 0, 0, 10, 0)).toBe(5);
  });

  it('is deterministic for a seed', () => {
    const run = (): number => {
      const g = new KiteLogic(mulberry32(3));
      for (let i = 0; i < 20 * 60; i++) g.update(DT);
      return g.y + g.stringHealth;
    };
    expect(run()).toBe(run());
  });

  it('keeps the kite inside the sky', () => {
    const g = new KiteLogic(mulberry32(1));
    g.key('ArrowUp', true);
    for (let i = 0; i < 600; i++) g.update(DT);
    expect(g.y).toBeGreaterThanOrEqual(50);
    g.key('ArrowUp', false);
    g.key('ArrowDown', true);
    for (let i = 0; i < 600; i++) g.update(DT);
    expect(g.y).toBeLessThanOrEqual(300);
  });

  function setupContact(g: KiteLogic): void {
    g.rivals.push({
      id: 99,
      x: g.x - 20,
      y: g.y,
      baseY: g.y,
      speed: 0,
      phase: 0,
      cut: 0,
      state: 'flying',
    });
  }

  it('crossing without tightening wears the string; tightening cuts safely', () => {
    const loose = new KiteLogic(mulberry32(1));
    loose.y = 150;
    setupContact(loose);
    loose.rivals[0]!.baseY = 150;
    for (let i = 0; i < 30; i++) {
      loose.y = 150;
      loose.update(DT);
    }
    expect(loose.contact).toBe(true);
    expect(loose.stringHealth).toBeLessThan(STRING_MAX - 5);

    const tight = new KiteLogic(mulberry32(1));
    tight.y = 150;
    setupContact(tight);
    tight.rivals[0]!.baseY = 150;
    tight.key('Space', true);
    for (let i = 0; i < 90 && tight.cuts === 0; i++) {
      tight.y = 150;
      tight.rivals[0]!.baseY = 150 - Math.sin(tight.time * 1.2) * 20;
      tight.update(DT);
    }
    expect(tight.cuts).toBe(1);
    expect(tight.stringHealth).toBeGreaterThan(STRING_MAX - 15);
  });

  it('snapped string ends the game as a loss', () => {
    const g = new KiteLogic(mulberry32(1));
    g.stringHealth = 0.1;
    g.y = 150;
    setupContact(g);
    g.rivals[0]!.baseY = 150;
    for (let i = 0; i < 20; i++) {
      g.y = 150;
      g.update(DT);
    }
    expect(g.flung).toBe(true);
    expect(g.done).toBe(true);
    expect(g.won).toBe(false);
  });

  it('time runs out after a minute; idle play does not win', () => {
    const g = new KiteLogic(mulberry32(2));
    for (let i = 0; i < (DURATION + 1) * 60 && !g.done; i++) g.update(DT);
    expect(g.done).toBe(true);
    expect(g.won).toBe(false);
    expect(RIVALS).toBeGreaterThan(CUTS_TO_WIN);
  });

  it('an auto-pilot that chases the nearest rival string while tightening can win', () => {
    let wins = 0;
    for (let s = 1; s <= 12; s++) {
      const g = new KiteLogic(mulberry32(s));
      g.key('Space', true);
      let n = 0;
      while (!g.done && n++ < 100000) {
        const r = g.rivals.find((x) => x.state === 'flying' && x.x + 120 > g.x);
        g.target = r ? { x: g.x, y: r.y + 4 } : { x: g.x, y: 170 };
        g.update(DT);
      }
      if (g.won) wins++;
    }
    expect(wins).toBeGreaterThan(6);
  });
});
