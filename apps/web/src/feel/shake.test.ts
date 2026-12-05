import { describe, expect, it } from 'vitest';
import {
  HIT_STOP_SCALE,
  HitStop,
  ShakeEnvelope,
  hitStopMs,
  shakeFromImpact,
  shakeFromPunch,
  type ShakeSample,
} from './shake';

const out = (): ShakeSample => ({ x: 0, y: 0, roll: 0 });

describe('ShakeEnvelope', () => {
  it('shakes after a hit and settles to exactly zero', () => {
    const s = new ShakeEnvelope();
    s.add(0.8);
    let peak = 0;
    for (let t = 0; t < 0.4; t += 0.01) peak = Math.max(peak, Math.abs(s.sample(t, out()).x));
    expect(peak).toBeGreaterThan(0.02);
    for (let i = 0; i < 100; i++) s.update(0.02);
    const z = s.sample(5, out());
    expect(z).toEqual({ x: 0, y: 0, roll: 0 });
  });
  it('bigger trauma shakes more', () => {
    const a = new ShakeEnvelope();
    const b = new ShakeEnvelope();
    a.add(0.2);
    b.add(0.9);
    const m = (e: ShakeEnvelope) => {
      let p = 0;
      for (let t = 0; t < 1; t += 0.007) p = Math.max(p, Math.abs(e.sample(t, out()).y));
      return p;
    };
    expect(m(b)).toBeGreaterThan(m(a) * 3);
  });
  it('reducedMotion disables it completely', () => {
    const s = new ShakeEnvelope();
    s.enabled = false;
    s.add(1);
    expect(s.trauma).toBe(0);
    for (let t = 0; t < 1; t += 0.01) expect(s.sample(t, out())).toEqual({ x: 0, y: 0, roll: 0 });
  });
  it('trauma is capped at 1', () => {
    const s = new ShakeEnvelope();
    s.add(0.8);
    s.add(0.8);
    expect(s.trauma).toBe(1);
  });
});

describe('impact scaling', () => {
  it('ignores bumps and scales collisions and punches', () => {
    expect(shakeFromImpact(3)).toBe(0);
    expect(shakeFromImpact(20)).toBeGreaterThan(shakeFromImpact(8));
    expect(shakeFromImpact(100)).toBeLessThanOrEqual(0.95);
    expect(shakeFromPunch(22)).toBeGreaterThan(shakeFromPunch(8));
    expect(shakeFromPunch(22)).toBeLessThanOrEqual(0.42);
  });
});

describe('hit-stop', () => {
  it('only strong blows, 40-80 ms', () => {
    expect(hitStopMs(8)).toBe(0);
    expect(hitStopMs(9)).toBe(0);
    for (const d of [11, 13, 22, 60]) {
      expect(hitStopMs(d)).toBeGreaterThanOrEqual(40);
      expect(hitStopMs(d)).toBeLessThanOrEqual(80);
    }
  });
  it('dips time for the requested duration, then returns to 1', () => {
    const h = new HitStop();
    expect(h.scale(0.016)).toBe(1);
    h.trigger(60);
    expect(h.scale(0.016)).toBe(HIT_STOP_SCALE);
    expect(h.scale(0.016)).toBe(HIT_STOP_SCALE);
    expect(h.scale(0.016)).toBe(HIT_STOP_SCALE);
    expect(h.scale(0.016)).toBe(HIT_STOP_SCALE); // 64 ms of real time covers the 60 ms stop
    expect(h.scale(0.016)).toBe(1);
    expect(h.active).toBe(false);
  });
  it('is disabled by reducedMotion', () => {
    const h = new HitStop();
    h.enabled = false;
    h.trigger(70);
    expect(h.scale(0.016)).toBe(1);
  });
  it('is capped at 80 ms', () => {
    const h = new HitStop();
    h.trigger(500);
    let frames = 0;
    while (h.scale(0.01) < 1 && frames < 100) frames++;
    expect(frames).toBeLessThanOrEqual(9);
  });
});
