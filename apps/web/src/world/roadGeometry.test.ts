import { describe, expect, it } from 'vitest';
import { chunkCoord, chunkKey } from './constants';
import { buildMembers, topChordY } from './bridge';
import { buildRoadGeometry, densify, distanceToSegment } from './roadGeometry';
import { ROADS, type RoadDef } from './roadData';

const straight = (x1: number, z1: number, x2: number, z2: number): RoadDef => ({
  id: 't',
  name: 't',
  kind: 'avenue',
  width: 10,
  points: [
    [x1, 0, z1],
    [x2, 0, z2],
  ],
});

describe('chunkCoord', () => {
  it('centres chunk 0 on the origin', () => {
    expect(chunkCoord(0)).toBe(0);
    expect(chunkCoord(39.9)).toBe(0);
    expect(chunkCoord(40.1)).toBe(1);
    expect(chunkCoord(-40.1)).toBe(-1);
  });
});

describe('densify', () => {
  it('keeps endpoints and limits piece length', () => {
    const d = densify(
      [
        [0, 0, 0],
        [100, 10, 0],
      ],
      12,
    );
    expect(d[0]).toEqual([0, 0, 0]);
    expect(d[d.length - 1]).toEqual([100, 10, 0]);
    for (let i = 1; i < d.length; i++) {
      expect(Math.hypot(d[i]![0] - d[i - 1]![0], d[i]![2] - d[i - 1]![2])).toBeLessThanOrEqual(12);
    }
    expect(d[Math.floor(d.length / 2)]![1]).toBeGreaterThan(0); // y interpolated
  });
});

describe('buildRoadGeometry', () => {
  it('winds triangles so normals point up, in every travel direction', () => {
    for (const [x2, z2] of [
      [50, 0],
      [-50, 0],
      [0, 50],
      [0, -50],
    ] as const) {
      const rg = buildRoadGeometry([straight(0, 0, x2, z2)]);
      const buf = [...rg.chunks.values()][0]!.marked;
      for (let t = 0; t < buf.idx.length; t += 3) {
        const v = (k: number) => buf.pos.slice(buf.idx[t + k]! * 3, buf.idx[t + k]! * 3 + 3);
        const [a, b, c] = [v(0), v(1), v(2)] as [number[], number[], number[]];
        const e1 = [b[0]! - a[0]!, b[2]! - a[2]!];
        const e2 = [c[0]! - a[0]!, c[2]! - a[2]!];
        expect(e1[1]! * e2[0]! - e1[0]! * e2[1]!).toBeGreaterThan(0);
      }
    }
  });

  it('assigns each quad to the chunk holding its midpoint', () => {
    const rg = buildRoadGeometry([straight(-100, 0, 100, 0)]);
    for (const key of rg.chunks.keys()) {
      const [cx] = key.split(',').map(Number);
      expect(Math.abs(cx!)).toBeLessThanOrEqual(chunkCoord(100));
    }
    expect(rg.chunks.has(chunkKey(0, 0))).toBe(true);
    expect(rg.chunks.has(chunkKey(1, 0))).toBe(true);
  });

  it('adds footpaths beside avenues and streets but not lanes or bridges', () => {
    const rg = buildRoadGeometry([straight(60, -300, 60, -200)]);
    const pave = [...rg.chunks.values()].reduce((n, c) => n + c.pave.idx.length, 0);
    expect(pave).toBeGreaterThan(0);
    const lane = buildRoadGeometry([{ ...straight(60, -300, 60, -200), kind: 'lane' }]);
    expect([...lane.chunks.values()].every((c) => c.pave.idx.length === 0)).toBe(true);
  });

  it('builds the default Kolkata network without empty roads', () => {
    expect(ROADS.length).toBeGreaterThan(20);
    expect(ROADS.every((r) => r.points.length >= 2)).toBe(true);
    expect(buildRoadGeometry(ROADS).chunks.size).toBeGreaterThan(50);
  });
});

describe('distanceToSegment', () => {
  it('measures to the nearest point on the segment', () => {
    const s = { ax: 0, az: 0, bx: 10, bz: 0, half: 3, road: 0 };
    expect(distanceToSegment(5, 4, s)).toBeCloseTo(4);
    expect(distanceToSegment(13, 4, s)).toBeCloseTo(5); // beyond the end: distance to endpoint
  });
});

describe('Howrah Bridge', () => {
  it('is symmetric and highest at the towers', () => {
    expect(topChordY(20)).toBeCloseTo(topChordY(-20));
    expect(topChordY(38)).toBeGreaterThan(topChordY(14));
    expect(topChordY(38)).toBeGreaterThan(topChordY(56));
  });
  it('generates a few hundred finite members', () => {
    const m = buildMembers();
    expect(m.length).toBeGreaterThan(300);
    expect(m.every((row) => row.every(Number.isFinite))).toBe(true);
  });
});
