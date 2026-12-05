import { describe, expect, it } from 'vitest';
import { SurfaceIndex, cellHash, surfaceAt } from './surface';
import type { RoadDef } from '../world/roadData';

const road = (kind: RoadDef['kind'], width: number, pts: [number, number][]): RoadDef => ({
  id: 'r',
  name: 'r',
  kind,
  width,
  points: pts.map(([x, z]) => [x, 0, z]),
});
const idx = new SurfaceIndex([
  road('avenue', 14, [
    [1000, -500],
    [1000, 500],
  ]),
]);

describe('surfaceAt', () => {
  it('is asphalt on the carriageway and stone on the footpath', () => {
    expect(surfaceAt(1003, 10, 0, 0, idx)).toBe('asphalt');
    expect(surfaceAt(1009, 10, 0, 0, idx)).toBe('stone'); // 9 m: 7 half + 2 on the pavement
    expect(surfaceAt(1020, 10, 0, 0, idx)).not.toBe('asphalt');
  });

  it('lanes have no footpath', () => {
    const lane = new SurfaceIndex([
      road('lane', 6, [
        [1000, -50],
        [1000, 50],
      ]),
    ]);
    expect(surfaceAt(1003.8, 0, 0, 0, lane)).not.toBe('stone');
    expect(surfaceAt(1002, 0, 0, 0, lane)).toBe('asphalt');
  });

  it('is wood on the bridge deck', () => {
    expect(surfaceAt(0, 0, 5, 0, idx)).toBe('wood');
    expect(surfaceAt(0, 0, 0, 0, idx)).not.toBe('wood');
  });

  it('is grass on the Maidan and earth on the river bank', () => {
    expect(surfaceAt(200, 100, 0, 0, idx)).toBe('grass');
    expect(surfaceAt(50, -300, 0, 0, idx)).toBe('earth');
  });

  it('wading in the river counts as water', () => {
    expect(surfaceAt(10, 100, 0, 0, idx)).toBe('puddle');
  });

  it('wet streets grow puddles, deterministically and only in some places', () => {
    let wetPuddles = 0;
    let dryPuddles = 0;
    for (let z = 0; z < 200; z += 2) {
      if (surfaceAt(1002, z, 0, 1, idx) === 'puddle') wetPuddles++;
      if (surfaceAt(1002, z, 0, 0, idx) === 'puddle') dryPuddles++;
    }
    expect(dryPuddles).toBe(0);
    expect(wetPuddles).toBeGreaterThan(20);
    expect(wetPuddles).toBeLessThan(100);
    expect(surfaceAt(1002, 40, 0, 1, idx)).toBe(surfaceAt(1002, 40, 0, 1, idx));
  });

  it('hash is in [0,1)', () => {
    for (let i = 0; i < 50; i++) {
      const h = cellHash(i * 3.3, i * -7.1);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(1);
    }
  });

  it('the real road network classifies without throwing', () => {
    expect(['asphalt', 'stone', 'puddle', 'grass', 'earth', 'wood']).toContain(
      surfaceAt(58, 100, 0, 0),
    );
  });
});
