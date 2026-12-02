import { describe, expect, it } from 'vitest';
import { safePosition, toSaveData } from './saveGame';

const START = { x: 62, y: 1, z: 48 };

describe('toSaveData', () => {
  it('clamps values and copies arrays', () => {
    const missions = { completed: ['a'], collected: ['a:b:0'], current: null };
    const d = toSaveData(
      { player: { x: 1, y: 2, z: 3 }, mode: 'onFoot', money: 99.6, chaos: 250, hour: 25, missions },
      1234,
    );
    expect(d).toMatchObject({ version: 1, savedAt: 1234, money: 100, chaos: 100, hour: 1 });
    expect(d.missions.completed).not.toBe(missions.completed);
  });
});

describe('safePosition', () => {
  it('keeps good positions and rejects garbage', () => {
    expect(safePosition({ x: 10, y: 0, z: 10 }, START)).toEqual({ x: 10, y: 0.9, z: 10 });
    expect(safePosition({ x: NaN, y: 0, z: 10 }, START)).toBe(START);
    expect(safePosition({ x: 9999, y: 0, z: 0 }, START)).toBe(START);
    expect(safePosition({ x: 0, y: -50, z: 0 }, START)).toBe(START);
  });
});
