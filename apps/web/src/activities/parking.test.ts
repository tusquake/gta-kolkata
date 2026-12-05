import { describe, expect, it } from 'vitest';
import {
  BAY_LENGTH,
  BAY_WIDTH,
  HOLD_SECONDS,
  MAX_ANGLE,
  PARKING_BAYS,
  ParkingTracker,
  bayFit,
  isInside,
  parkingReward,
  parkingScore,
} from './parking';

const bay = { id: 't', site: { bn: 'ক', en: 'T' }, x: 100, z: 50, heading: Math.PI / 2 };

describe('bayFit', () => {
  it('is zero for a perfectly parked vehicle, either way round', () => {
    const a = bayFit(bay, 100, 50, Math.PI / 2);
    const b = bayFit(bay, 100, 50, -Math.PI / 2);
    for (const f of [a, b]) {
      expect(f.along).toBeCloseTo(0);
      expect(f.lateral).toBeCloseTo(0);
      expect(f.angle).toBeCloseTo(0);
    }
  });
  it('measures offsets along and across the bay', () => {
    const f = bayFit(bay, 101, 51, Math.PI / 2 + 0.2);
    expect(Math.abs(f.along)).toBeCloseTo(1);
    expect(Math.abs(f.lateral)).toBeCloseTo(1);
    expect(f.angle).toBeCloseTo(0.2);
  });
  it('treats a sideways vehicle as 90 degrees off', () => {
    expect(bayFit(bay, 100, 50, 0).angle).toBeCloseTo(Math.PI / 2);
  });
});

describe('isInside', () => {
  const ok = { along: 0, lateral: 0, angle: 0 };
  it('accepts a neat fit', () => expect(isInside(ok, 4)).toBe(true));
  it('rejects too wide, too far, too crooked, too long', () => {
    expect(isInside({ ...ok, lateral: BAY_WIDTH }, 4)).toBe(false);
    expect(isInside({ ...ok, along: BAY_LENGTH }, 4)).toBe(false);
    expect(isInside({ ...ok, angle: MAX_ANGLE + 0.1 }, 4)).toBe(false);
    expect(isInside(ok, 10)).toBe(false);
  });
});

describe('parkingScore and reward', () => {
  it('is 100 when perfect and falls with errors', () => {
    expect(parkingScore({ along: 0, lateral: 0, angle: 0 })).toMatchObject({
      accuracy: 100,
      grade: 'perfect',
    });
    const sloppy = parkingScore({ along: 1.5, lateral: 1, angle: 0.3 });
    expect(sloppy.accuracy).toBeLessThan(50);
    expect(sloppy.grade).not.toBe('perfect');
  });
  it('weights angle most', () => {
    const crooked = parkingScore({ along: 0, lateral: 0, angle: MAX_ANGLE / 2 }).accuracy;
    const off = parkingScore({ along: 0, lateral: BAY_WIDTH / 4, angle: 0 }).accuracy;
    expect(crooked).toBeLessThan(off + 1);
    expect(crooked).toBeGreaterThanOrEqual(0);
  });
  it('rewards stay small and grow with accuracy', () => {
    expect(parkingReward(0).money).toBeGreaterThan(0);
    expect(parkingReward(100).money).toBeLessThanOrEqual(60);
    expect(parkingReward(100).money).toBeGreaterThan(parkingReward(40).money);
    expect(parkingReward(100).xp).toBeGreaterThan(parkingReward(10).xp);
    expect(parkingReward(999).money).toBe(parkingReward(100).money);
  });
});

describe('PARKING_BAYS', () => {
  it('covers Park Street, Gariahat and the stadium with unique ids', () => {
    const ids = PARKING_BAYS.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    const sites = new Set(PARKING_BAYS.map((b) => b.site.en));
    for (const s of ['Park Street', 'Gariahat', 'Stadium']) expect(sites.has(s)).toBe(true);
  });
  it('does not overlap bays in a row', () => {
    for (const a of PARKING_BAYS) {
      for (const b of PARKING_BAYS) {
        if (a === b) continue;
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(BAY_LENGTH);
      }
    }
  });
});

describe('ParkingTracker', () => {
  const still = { x: 100, z: 50, heading: Math.PI / 2, speed: 0, length: 4 };
  it('pays once after holding still and straight for 2 s', () => {
    const t = new ParkingTracker([bay]);
    let r = null;
    let now = 0;
    for (let i = 0; i < 30 && !r; i++) {
      now += 0.1;
      r = t.update(0.1, now, still);
    }
    expect(r).not.toBeNull();
    expect(now).toBeGreaterThanOrEqual(HOLD_SECONDS - 0.01);
    expect(r!.score.accuracy).toBe(100);
    // Staying put does not pay again (cooldown).
    for (let i = 0; i < 100; i++) {
      now += 0.1;
      expect(t.update(0.1, now, still)).toBeNull();
    }
  });
  it('resets when the vehicle moves, leaves, or is on foot', () => {
    const t = new ParkingTracker([bay]);
    t.update(1.5, 1.5, still);
    expect(t.progress).toBeGreaterThan(0.5);
    expect(t.update(0.1, 1.6, { ...still, speed: 3 })).toBeNull();
    expect(t.progress).toBe(0);
    t.update(1.5, 3, still);
    expect(t.update(0.6, 3.6, null)).toBeNull();
    expect(t.progress).toBe(0);
    expect(t.update(0.6, 4.2, still)).toBeNull(); // timer restarted
  });
  it('ignores crooked or misplaced vehicles', () => {
    const t = new ParkingTracker([bay]);
    for (let i = 0; i < 40; i++) {
      expect(t.update(0.1, i * 0.1, { ...still, heading: 0 })).toBeNull();
      expect(t.update(0.1, i * 0.1, { ...still, x: 130 })).toBeNull();
    }
  });
});
