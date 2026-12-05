import { describe, expect, it } from 'vitest';
import {
  CAMERA_COOLDOWN,
  CameraCooldowns,
  FINE_MAX,
  FINE_MIN,
  FineBook,
  SPEED_TOLERANCE,
  SPEED_ZONES,
  checkSpeedZone,
  crossedLine,
  inZone,
  isExempt,
  isRedLightViolation,
  redLightFine,
  speedFine,
} from './fines';

describe('speedFine', () => {
  it('is free within the limit plus tolerance', () => {
    expect(speedFine(30, 40)).toBe(0);
    expect(speedFine(40 + SPEED_TOLERANCE, 40)).toBe(0);
    expect(speedFine(NaN, 40)).toBe(0);
  });
  it('starts at the minimum and grows with the overshoot', () => {
    const a = speedFine(40 + SPEED_TOLERANCE + 1, 40);
    const b = speedFine(70, 40);
    expect(a).toBeGreaterThanOrEqual(FINE_MIN);
    expect(b).toBeGreaterThan(a);
  });
  it('is capped at the maximum and always a multiple of 10', () => {
    expect(speedFine(300, 40)).toBe(FINE_MAX);
    for (const s of [50, 57, 63, 71, 88]) {
      const f = speedFine(s, 40);
      expect(f % 10).toBe(0);
      expect(f).toBeGreaterThanOrEqual(FINE_MIN);
      expect(f).toBeLessThanOrEqual(FINE_MAX);
    }
  });
});

describe('redLightFine', () => {
  it('stays in the Rs100-500 band', () => {
    for (const s of [10, 40, 80, 200]) {
      const f = redLightFine(s);
      expect(f).toBeGreaterThanOrEqual(FINE_MIN);
      expect(f).toBeLessThanOrEqual(FINE_MAX);
    }
    expect(redLightFine(100)).toBeGreaterThan(redLightFine(20));
  });
});

describe('red-light detection', () => {
  const base = {
    prevAlong: -1,
    along: 1,
    lateral: 2,
    half: 7,
    speedKmh: 40,
    redNow: true,
    redBefore: true,
  };
  it('crossedLine needs a sign flip near the line', () => {
    expect(crossedLine(-1, 1)).toBe(true);
    expect(crossedLine(1, -1)).toBe(true);
    expect(crossedLine(-1, -0.5)).toBe(false);
    expect(crossedLine(-30, 30)).toBe(false);
  });
  it('fines a fast crossing on a settled red', () => {
    expect(isRedLightViolation(base)).toBe(true);
  });
  it('does not fine yellow, a fresh red, crawling, or another road', () => {
    expect(isRedLightViolation({ ...base, redNow: false })).toBe(false);
    expect(isRedLightViolation({ ...base, redBefore: false })).toBe(false);
    expect(isRedLightViolation({ ...base, speedKmh: 5 })).toBe(false);
    expect(isRedLightViolation({ ...base, lateral: 40 })).toBe(false);
  });
});

describe('speed camera zones', () => {
  const z = SPEED_ZONES[0]!;
  it('has 5-6 distinct zones with sane limits and poles near their stretch', () => {
    expect(SPEED_ZONES.length).toBeGreaterThanOrEqual(5);
    expect(SPEED_ZONES.length).toBeLessThanOrEqual(6);
    expect(new Set(SPEED_ZONES.map((s) => s.id)).size).toBe(SPEED_ZONES.length);
    for (const s of SPEED_ZONES) {
      expect(s.limitKmh).toBeGreaterThanOrEqual(30);
      expect(Math.hypot(s.post.x - s.x, s.post.z - s.z)).toBeLessThan(s.radius);
    }
  });
  it('fines once per pass, then respects the cooldown', () => {
    const cd = new CameraCooldowns();
    const f = checkSpeedZone(z, { x: z.x, z: z.z }, 90, false, cd, 100);
    expect(f?.kind).toBe('speed');
    expect(f?.amount).toBeGreaterThanOrEqual(FINE_MIN);
    expect(checkSpeedZone(z, { x: z.x, z: z.z }, 90, false, cd, 101)).toBeNull();
    expect(
      checkSpeedZone(z, { x: z.x, z: z.z }, 90, false, cd, 100 + CAMERA_COOLDOWN + 1),
    ).not.toBeNull();
  });
  it('ignores slow, far away and exempt vehicles', () => {
    const cd = new CameraCooldowns();
    expect(checkSpeedZone(z, { x: z.x, z: z.z }, 20, false, cd, 0)).toBeNull();
    expect(checkSpeedZone(z, { x: z.x + 500, z: z.z }, 120, false, cd, 0)).toBeNull();
    expect(checkSpeedZone(z, { x: z.x, z: z.z }, 120, true, cd, 0)).toBeNull();
    expect(inZone(z, z.x + z.radius - 1, z.z)).toBe(true);
  });
  it('exempts sirens', () => {
    expect(isExempt({ siren: true, id: 'ambulance' })).toBe(true);
    expect(isExempt({ id: 'police' })).toBe(true);
    expect(isExempt({ id: 'taxi' })).toBe(false);
  });
});

describe('FineBook', () => {
  it('accumulates, pays partially and never goes negative', () => {
    const b = new FineBook();
    b.issue(300);
    b.issue(200);
    expect(b.due).toBe(500);
    expect(b.pay(120)).toBe(120);
    expect(b.due).toBe(380);
    expect(b.pay(10000)).toBe(380);
    expect(b.due).toBe(0);
    expect(b.pay(50)).toBe(0);
  });
  it('ignores bad amounts and reloads safely', () => {
    const b = new FineBook();
    b.issue(-5);
    b.issue(NaN);
    expect(b.due).toBe(0);
    const c = FineBook.fromJSON({ due: 250, issued: 2, paidTotal: 100 });
    expect(c.due).toBe(250);
    expect(FineBook.fromJSON({ due: -1 }).due).toBe(0);
    expect(FineBook.fromJSON('junk').due).toBe(0);
    expect(FineBook.fromJSON(b.toJSON()).due).toBe(0);
  });
  it('notifies on change', () => {
    let n = 0;
    const b = new FineBook(() => n++);
    b.issue(100);
    b.pay(100);
    expect(n).toBe(2);
  });
});
