import { describe, expect, it } from 'vitest';
import {
  Puffs,
  SKID_CAPACITY,
  SKID_THRESHOLD,
  SkidBuffer,
  WheelTrail,
  skidAlpha,
  slipAmount,
  squealParams,
} from './skid';

const base = { lateral: 0, forward: 15, throttle: 1, handbrake: false, grounded: true };

describe('slipAmount', () => {
  it('is zero when driving straight, slow, or airborne', () => {
    expect(slipAmount(base)).toBe(0);
    expect(slipAmount({ ...base, lateral: 2, forward: 1 })).toBe(0);
    expect(slipAmount({ ...base, lateral: 6, grounded: false })).toBe(0);
  });
  it('grows with sideways speed', () => {
    const a = slipAmount({ ...base, lateral: 3 });
    const b = slipAmount({ ...base, lateral: 6 });
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(b).toBeLessThanOrEqual(1);
  });
  it('a hard stop from speed and a handbrake turn skid, a gentle one does not', () => {
    expect(slipAmount({ ...base, forward: 22, throttle: -1 })).toBeGreaterThan(SKID_THRESHOLD);
    expect(slipAmount({ ...base, forward: 12, throttle: -1 })).toBeLessThan(SKID_THRESHOLD);
    expect(slipAmount({ ...base, forward: 14, handbrake: true })).toBeGreaterThan(SKID_THRESHOLD);
    expect(slipAmount({ ...base, forward: -15, throttle: -1 })).toBe(0); // reversing, not braking
  });
});

describe('squealParams', () => {
  it('is silent below the threshold, louder with more slip, quieter in calm', () => {
    expect(squealParams(0.1, 20).gain).toBe(0);
    expect(squealParams(0.9, 20).gain).toBeGreaterThan(squealParams(0.4, 20).gain);
    expect(squealParams(0.9, 20, true).gain).toBeLessThan(squealParams(0.9, 20).gain);
    expect(squealParams(0.9, 30).freq).toBeGreaterThan(squealParams(0.9, 10).freq);
  });
});

describe('skidAlpha', () => {
  it('fades over time and is subtler on wet roads', () => {
    expect(skidAlpha(1, 0, 0)).toBeGreaterThan(skidAlpha(1, 20, 0));
    expect(skidAlpha(1, 100, 0)).toBe(0);
    expect(skidAlpha(1, 2, 1)).toBeLessThan(skidAlpha(1, 2, 0));
    expect(skidAlpha(1, 20, 1)).toBe(0); // wet marks wash out sooner
  });
});

describe('SkidBuffer', () => {
  it('is a ring: never exceeds capacity, oldest overwritten, ordered', () => {
    const b = new SkidBuffer();
    for (let i = 0; i < SKID_CAPACITY + 50; i++) b.push(i, 0, i + 1, 0, 0, 0.2, 1, i);
    expect(b.count).toBe(SKID_CAPACITY);
    expect(b.birth[b.slot(0)]).toBe(50);
    expect(b.birth[b.slot(SKID_CAPACITY - 1)]).toBe(SKID_CAPACITY + 49);
  });
  it('small buffer wraps', () => {
    const b = new SkidBuffer(3);
    for (let i = 0; i < 5; i++) b.push(0, 0, 0, 0, 0, 0.2, 1, i);
    expect([0, 1, 2].map((n) => b.birth[b.slot(n)])).toEqual([2, 3, 4]);
  });
});

describe('WheelTrail', () => {
  it('draws a strip while slipping and breaks when grip returns', () => {
    const b = new SkidBuffer();
    const t = new WheelTrail();
    for (let i = 0; i < 6; i++) t.track(b, 0, i * 0.6, 0, 0, 0.8, 0.2, i);
    const n = b.count;
    expect(n).toBeGreaterThanOrEqual(4);
    t.track(b, 0, 4, 0, 0, 0.0, 0.2, 7); // grip: ends
    t.track(b, 0, 30, 0, 0, 0.8, 0.2, 8); // new skid elsewhere: no joining line
    expect(b.count).toBe(n);
  });
  it('ignores tiny moves', () => {
    const b = new SkidBuffer();
    const t = new WheelTrail();
    t.track(b, 1, 0, 0, 0, 0.8, 0.2, 0);
    t.track(b, 1, 0.1, 0, 0, 0.8, 0.2, 0.1);
    expect(b.count).toBe(0);
  });
});

describe('Puffs', () => {
  it('rise, expire and recycle', () => {
    const p = new Puffs(4);
    for (let i = 0; i < 6; i++) p.emit(0, 0, 0, 0, 1, 0, 1, 1);
    expect(p.aliveCount).toBe(4);
    p.update(0.5);
    expect(p.y[0]).toBeCloseTo(0.5);
    p.update(0.6);
    expect(p.aliveCount).toBe(0);
  });
});
