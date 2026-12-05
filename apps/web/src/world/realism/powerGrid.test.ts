import { describe, expect, it } from 'vitest';
import { OUTAGE_MAX, OUTAGE_MIN, PowerGrid } from './powerGrid';

function seeded(seed = 5): () => number {
  let a = seed;
  return () => {
    a = (a * 1664525 + 1013904223) % 4294967296;
    return a / 4294967296;
  };
}

describe('power grid', () => {
  it('is steady in fair weather and drizzle', () => {
    const g = new PowerGrid(seeded());
    for (let t = 0; t < 600; t += 0.1) {
      g.update(0.1, { rain: 0.35 });
      expect(g.level).toBe(1);
    }
    expect(g.outages).toBe(0);
  });

  it('flickers in a storm', () => {
    const g = new PowerGrid(seeded(9));
    let dips = 0;
    for (let t = 0; t < 120; t += 0.02) {
      g.update(0.02, { rain: 1, calm: true });
      if (g.level < 1 && !g.out) dips++;
    }
    expect(dips).toBeGreaterThan(5);
  });

  it('has blackouts of 5 to 15 seconds and signals the return once each', () => {
    const g = new PowerGrid(seeded(2));
    let returns = 0;
    let len = 0;
    const lens: number[] = [];
    for (let t = 0; t < 3000; t += 0.1) {
      const wasOut = g.out;
      g.update(0.1, { rain: 1 });
      if (g.out) len += 0.1;
      if (wasOut && !g.out) {
        lens.push(len);
        len = 0;
      }
      if (g.out) expect(g.level).toBe(0);
      if (g.takeReturn()) returns++;
    }
    expect(g.outages).toBeGreaterThan(2);
    expect(returns).toBe(lens.length);
    for (const l of lens) {
      expect(l).toBeGreaterThanOrEqual(OUTAGE_MIN - 0.2);
      expect(l).toBeLessThanOrEqual(OUTAGE_MAX + 0.2);
    }
    expect(g.takeReturn()).toBe(false);
  });

  it('keeps a cooldown between blackouts', () => {
    const g = new PowerGrid(seeded(4));
    let lastEnd = -Infinity;
    for (let t = 0; t < 3000; t += 0.1) {
      const wasOut = g.out;
      g.update(0.1, { rain: 1 });
      if (!wasOut && g.out) expect(t - lastEnd).toBeGreaterThan(40);
      if (wasOut && !g.out) lastEnd = t;
    }
  });

  it('calm mode never blacks out', () => {
    const g = new PowerGrid(seeded(2));
    for (let t = 0; t < 3000; t += 0.1) g.update(0.1, { rain: 1, calm: true });
    expect(g.outages).toBe(0);
  });
});
