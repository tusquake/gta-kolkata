import { describe, expect, it } from 'vitest';
import {
  BLINK_PERIOD,
  VehicleLights,
  blinkPhase,
  indicatorFor,
  indicatorForTurn,
  isBraking,
  lightsOn,
} from './lights';
import { BUS, TAXI } from './vehicleSpecs';

describe('lightsOn', () => {
  it('is off in daylight and on at night', () => {
    expect(lightsOn(12, 0)).toBe(false);
    expect(lightsOn(7, 0)).toBe(false);
    expect(lightsOn(18, 0)).toBe(true);
    expect(lightsOn(23.5, 0)).toBe(true);
    expect(lightsOn(3, 0)).toBe(true);
    expect(lightsOn(5.5, 0)).toBe(false);
  });
  it('turns on in heavy rain and wraps the hour', () => {
    expect(lightsOn(12, 0.3)).toBe(false);
    expect(lightsOn(12, 0.8)).toBe(true);
    expect(lightsOn(36, 0)).toBe(false);
    expect(lightsOn(-2, 0)).toBe(true);
  });
});

describe('blinkPhase', () => {
  it('alternates on and off every half period', () => {
    expect(blinkPhase(0)).toBe(1);
    expect(blinkPhase(BLINK_PERIOD * 0.25)).toBe(1);
    expect(blinkPhase(BLINK_PERIOD * 0.75)).toBe(0);
    expect(blinkPhase(BLINK_PERIOD * 1.1)).toBe(1);
  });
  it('handles negative time', () => {
    expect([0, 1]).toContain(blinkPhase(-0.3));
  });
});

describe('isBraking', () => {
  it('brakes when the throttle opposes motion', () => {
    expect(isBraking(10, -1, false)).toBe(true);
    expect(isBraking(-5, 1, false)).toBe(true);
  });
  it('does not brake when accelerating or coasting', () => {
    expect(isBraking(10, 1, false)).toBe(false);
    expect(isBraking(10, 0, false)).toBe(false);
  });
  it('handbrake counts, also when stopped', () => {
    expect(isBraking(10, 1, true)).toBe(true);
    expect(isBraking(0, 0, true)).toBe(true);
    expect(isBraking(0.1, -1, false)).toBe(false);
  });
});

describe('indicators', () => {
  it('needs real steering at speed', () => {
    expect(indicatorFor(1, 10)).toBe('right');
    expect(indicatorFor(-1, -10)).toBe('left');
    expect(indicatorFor(0.2, 10)).toBeNull();
    expect(indicatorFor(1, 0.5)).toBeNull();
  });
  it('NPC turns: positive heading change is a left turn', () => {
    expect(indicatorForTurn(0.5)).toBe('left');
    expect(indicatorForTurn(-0.5)).toBe('right');
    expect(indicatorForTurn(0.05)).toBeNull();
  });
});

describe('VehicleLights', () => {
  it('is hidden until something is on, and shows the right lamps', () => {
    const l = new VehicleLights(TAXI);
    expect(l.group.visible).toBe(false);
    l.set({ headlights: true, braking: false, indicator: null, blink: 1 });
    expect(l.group.visible).toBe(true);
    l.set({ headlights: false, braking: false, indicator: null, blink: 1 });
    expect(l.group.visible).toBe(false);
  });
  it('builds for wide vehicles too', () => {
    const l = new VehicleLights(BUS, false);
    l.set({ headlights: false, braking: true, indicator: 'left', blink: 1 });
    expect(l.group.visible).toBe(true);
  });
});
