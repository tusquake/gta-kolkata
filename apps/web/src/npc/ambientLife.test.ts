import { describe, expect, it } from 'vitest';
import { AmbientLife, isConchTime, orbitPoint } from './ambientLife';

describe('ambient life helpers', () => {
  it('orbit points stay on the circle', () => {
    for (const a of [0, 1, 2.5, 5]) {
      const p = orbitPoint(10, -4, 8, a);
      expect(Math.hypot(p.x - 10, p.z + 4)).toBeCloseTo(8);
    }
  });
  it('conch and ulu time is a short window around 18:00', () => {
    expect(isConchTime(17.9)).toBe(false);
    expect(isConchTime(18.1)).toBe(true);
    expect(isConchTime(18.5)).toBe(false);
  });
});

describe('AmbientLife', () => {
  const stalls = Array.from({ length: 20 }, (_, i) => ({
    x: 100 + i * 7,
    z: 40 + i * 3,
    type: i % 4,
  }));
  const make = () => new AmbientLife(stalls, () => 0.5);

  it('builds animals, crowds and kites and updates without errors', () => {
    const life = make();
    expect(life.group.children.length).toBeGreaterThan(60);
    for (let i = 0; i < 120; i++)
      life.update(1 / 30, { x: 205, z: 100 }, { hour: 16, rain: 0, kites: true });
  });

  it('shows kites only when asked and only in daylight', () => {
    const life = make();
    const kites = () =>
      life.group.children.filter(
        (c) => (c as { geometry?: { type?: string } }).geometry?.type === 'PlaneGeometry',
      );
    life.update(0.1, { x: 0, z: 0 }, { hour: 12, rain: 0, kites: false });
    expect(kites().every((k) => !k.visible)).toBe(true);
    life.update(0.1, { x: 0, z: 0 }, { hour: 12, rain: 0, kites: true });
    expect(kites().every((k) => k.visible)).toBe(true);
    life.update(0.1, { x: 0, z: 0 }, { hour: 21, rain: 0, kites: true });
    expect(kites().every((k) => !k.visible)).toBe(true);
  });

  it('crows shelter in heavy rain', () => {
    const life = make();
    life.update(0.1, { x: 0, z: 0 }, { hour: 12, rain: 1, kites: false });
    const crow = life.group.children[0]!;
    expect(crow.visible).toBe(false);
  });

  it('pigeons scatter when the player walks up to them', () => {
    const life = make();
    const pigeon = life.group.children[14]!; // first pigeon follows the 14 crows
    const y0 = pigeon.position.y;
    for (let i = 0; i < 30; i++)
      life.update(
        1 / 30,
        { x: pigeon.position.x + 1, z: pigeon.position.z },
        { hour: 12, rain: 0, kites: false },
      );
    expect(pigeon.position.y).toBeGreaterThan(y0 + 1);
  });
});
