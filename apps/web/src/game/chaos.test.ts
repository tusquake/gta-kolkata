import { describe, expect, it } from 'vitest';
import { CHASE_START, ChaosMeter } from './chaos';

describe('ChaosMeter', () => {
  it('clamps to 0..100 and triggers a chase at the threshold', () => {
    const c = new ChaosMeter();
    c.add(CHASE_START - 1);
    expect(c.shouldStartChase).toBe(false);
    c.add(5);
    expect(c.shouldStartChase).toBe(true);
    c.add(500);
    expect(c.value).toBe(100);
    c.add(-500);
    expect(c.value).toBe(0);
  });

  it('only cools down after a calm spell', () => {
    const c = new ChaosMeter();
    c.add(50);
    c.update(2);
    expect(c.value).toBe(50);
    c.update(10);
    expect(c.value).toBeLessThan(40);
    expect(c.shouldEndChase).toBe(false);
  });

  it('new mayhem resets the calm timer', () => {
    const c = new ChaosMeter();
    c.add(30);
    c.update(5);
    const before = c.value;
    c.add(5);
    c.update(1);
    expect(c.value).toBe(before + 5);
  });
});
