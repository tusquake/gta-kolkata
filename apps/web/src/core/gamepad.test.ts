import { describe, expect, it } from 'vitest';
import {
  BTN,
  GamepadController,
  applyCurve,
  applyDeadzone,
  mapGamepad,
  navHeld,
  pickPad,
  risingEdges,
  type PadLike,
} from './gamepad';

function pad(
  over: { axes?: number[]; down?: number[]; values?: Record<number, number> } = {},
): PadLike {
  const buttons = Array.from({ length: 17 }, (_, i) => ({
    pressed: (over.down ?? []).includes(i) || (over.values?.[i] ?? 0) > 0.5,
    value: over.values?.[i] ?? ((over.down ?? []).includes(i) ? 1 : 0),
  }));
  return {
    id: 'Fake',
    mapping: 'standard',
    connected: true,
    axes: over.axes ?? [0, 0, 0, 0],
    buttons,
  };
}

describe('sticks', () => {
  it('dead zone swallows drift and rescales the rest', () => {
    expect(applyDeadzone(0.1, 0.05, 0.18)).toEqual([0, 0]);
    const [x] = applyDeadzone(1, 0, 0.2);
    expect(x).toBeCloseTo(1);
    const [h] = applyDeadzone(0.6, 0, 0.2);
    expect(h).toBeCloseTo(0.5);
    expect(applyDeadzone(NaN, 1, 0.2)[1]).toBeGreaterThan(0);
  });
  it('curve keeps direction and softens the middle', () => {
    const [x, y] = applyCurve(-0.5, 0, 2);
    expect(x).toBeCloseTo(-0.25);
    expect(y).toBeCloseTo(0);
    expect(applyCurve(0, 0, 2)).toEqual([0, 0]);
  });
});

describe('mapGamepad', () => {
  it('left stick maps to WASD past the threshold only', () => {
    expect(mapGamepad(pad({ axes: [0, -0.3, 0, 0] }), 'foot').keys.size).toBe(0);
    const k = mapGamepad(pad({ axes: [0.9, -0.9, 0, 0] }), 'foot').keys;
    expect(k.has('KeyW') && k.has('KeyD')).toBe(true);
  });
  it('on foot: A jump, B run, X enter, Y mission, bumpers punch/kick', () => {
    const k = mapGamepad(pad({ down: [BTN.A, BTN.B, BTN.X, BTN.Y, BTN.RB, BTN.LB] }), 'foot').keys;
    expect([...k].sort()).toEqual(['Comma', 'KeyE', 'KeyF', 'Period', 'ShiftLeft', 'Space']);
  });
  it('driving: A and RT accelerate, LT brakes, B handbrakes', () => {
    expect(mapGamepad(pad({ down: [BTN.A] }), 'driving').keys.has('KeyW')).toBe(true);
    expect(mapGamepad(pad({ values: { [BTN.RT]: 0.8 } }), 'driving').keys.has('KeyW')).toBe(true);
    expect(mapGamepad(pad({ values: { [BTN.LT]: 0.8 } }), 'driving').keys.has('KeyS')).toBe(true);
    expect(mapGamepad(pad({ values: { [BTN.LT]: 0.1 } }), 'driving').keys.has('KeyS')).toBe(false);
    expect(mapGamepad(pad({ down: [BTN.B] }), 'driving').keys.has('Space')).toBe(true);
    expect(mapGamepad(pad({ down: [BTN.A] }), 'driving').keys.has('Space')).toBe(false);
  });
  it('d-pad: radio, talk, map, eat; Start reported separately', () => {
    const f = mapGamepad(pad({ down: [BTN.UP, BTN.DOWN, BTN.LEFT, BTN.RIGHT, BTN.START] }), 'foot');
    expect([...f.keys].sort()).toEqual(['KeyI', 'KeyN', 'KeyQ', 'KeyX']);
    expect(f.start).toBe(true);
  });
  it('photo mode: A shoots, d-pad changes filter, stick does not walk', () => {
    const f = mapGamepad(pad({ axes: [1, 1, 0, 0], down: [BTN.A, BTN.LEFT] }), 'photo');
    expect([...f.keys].sort()).toEqual(['ArrowLeft', 'Enter']);
  });
  it('right stick gives look', () => {
    expect(mapGamepad(pad({ axes: [0, 0, 1, 0] }), 'foot').look[0]).toBeCloseTo(1);
  });
});

describe('menu navigation', () => {
  it('reads d-pad, stick, A and B and reports rising edges', () => {
    const a = navHeld(pad({ down: [BTN.DOWN, BTN.A] }));
    expect([...a].sort()).toEqual(['confirm', 'down']);
    expect(navHeld(pad({ axes: [0, 0.3, 0, 0] })).size).toBe(0);
    expect(navHeld(pad({ axes: [0, 0.9, 0, 0] })).has('down')).toBe(true);
    const b = navHeld(pad({ down: [BTN.DOWN, BTN.B] }));
    expect(risingEdges(a, b)).toEqual(['back']);
  });
});

describe('pickPad', () => {
  it('prefers standard mapping and skips nulls and disconnected pads', () => {
    const odd = { ...pad(), mapping: '' };
    const std = pad();
    expect(pickPad([null, { ...pad(), connected: false }, odd, std])).toBe(std);
    expect(pickPad([null, odd])).toBe(odd);
    expect(pickPad([])).toBeNull();
  });
});

describe('GamepadController', () => {
  it('feeds virtual keys and look, releases them, and announces the pad once', () => {
    const calls: string[] = [];
    let look = 0;
    const input = {
      setVirtual: (c: string, d: boolean) => calls.push(`${c}:${d ? 1 : 0}`),
      addLook: (x: number) => (look += x),
    };
    let current: PadLike | null = pad({ down: [BTN.X], axes: [0, 0, 1, 0] });
    const ctl = new GamepadController(input as never, () => [current]);
    const ids: string[] = [];
    ctl.onConnect = (id) => ids.push(id);
    const r1 = ctl.poll(0.1, 'foot', false);
    expect(calls).toEqual(['KeyF:1']);
    expect(look).toBeGreaterThan(0);
    expect(ids).toEqual(['Fake']);
    current = pad();
    ctl.poll(0.1, 'foot', false);
    expect(calls).toEqual(['KeyF:1', 'KeyF:0']);
    expect(ids).toHaveLength(1);
    expect(r1.startPressed).toBe(false);
    current = pad({ down: [BTN.START, BTN.DOWN] });
    const r = ctl.poll(0.1, 'foot', true);
    expect(r.startPressed).toBe(true);
    expect(r.nav).toEqual(['down']);
    expect(calls).toEqual(['KeyF:1', 'KeyF:0']); // UI open: no game keys
    expect(ctl.poll(0.1, 'foot', true).startPressed).toBe(false);
  });
});
