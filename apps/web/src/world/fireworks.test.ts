import { describe, expect, it } from 'vitest';
import { Fireworks } from './fireworks';

describe('Fireworks', () => {
  it('is hidden until a burst, then fades out and hides again', () => {
    const f = new Fireworks();
    expect(f.points.visible).toBe(false);
    f.burst(0, 30, 0, 0xff8800);
    expect(f.points.visible).toBe(true);
    expect(f.active).toBe(1);
    f.update(0.5);
    const pos = f.points.geometry.attributes.position!.array as Float32Array;
    expect(pos.some((v) => v !== 0)).toBe(true);
    f.update(5);
    expect(f.active).toBe(0);
    expect(f.points.visible).toBe(false);
  });

  it('re-uses its fixed pool instead of growing', () => {
    const f = new Fireworks();
    const before = f.points.geometry.attributes.position!.array.length;
    for (let i = 0; i < 50; i++) f.burst(i, 20, 0, 0xffffff);
    expect(f.active).toBeLessThanOrEqual(10);
    expect(f.points.geometry.attributes.position!.array.length).toBe(before);
  });

  it('particles fall under gravity', () => {
    const f = new Fireworks();
    f.burst(0, 50, 0, 0xffffff, () => 0.5); // no net horizontal push, speed 11
    const pos = f.points.geometry.attributes.position!.array as Float32Array;
    const y0 = pos[1]!;
    f.update(1.5);
    expect(pos[1]).toBeLessThan(y0 + 11 * 1.5);
  });
});
