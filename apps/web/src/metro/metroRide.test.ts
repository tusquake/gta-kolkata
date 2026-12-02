import { describe, expect, it } from 'vitest';
import { METRO_STATIONS } from './metroData';
import { Ride, pathThrough, routeBetween } from './metroRide';

describe('routeBetween', () => {
  it('goes along a line and changes at Esplanade', () => {
    expect(routeBetween('maidan', 'kalighat')).toEqual(['maidan', 'park-street', 'kalighat']);
    expect(routeBetween('howrah-maidan', 'maidan')).toEqual([
      'howrah-maidan',
      'esplanade',
      'maidan',
    ]);
    expect(routeBetween('dakshineswar', 'kavi-subhash')).toHaveLength(7);
  });
  it('returns null for the same station and for unknown ones', () => {
    expect(routeBetween('maidan', 'maidan')).toBeNull();
    expect(routeBetween('maidan', 'atlantis')).toBeNull();
  });
  it('every station can reach every other', () => {
    for (const a of METRO_STATIONS)
      for (const b of METRO_STATIONS)
        if (a.id !== b.id) expect(routeBetween(a.id, b.id)).not.toBeNull();
  });
});

describe('pathThrough', () => {
  it('dips under the river between Howrah Maidan and Esplanade', () => {
    const p = pathThrough(['howrah-maidan', 'esplanade']);
    expect(Math.min(...p.points.map((q) => q[1]))).toBeLessThan(-12);
    expect(p.stops).toHaveLength(2);
    expect(p.stops[0]).toBe(0);
  });
});

describe('Ride', () => {
  const run = (ids: string[]) => {
    const r = new Ride(ids);
    const stops: number[] = [];
    let maxSpeed = 0;
    let last = -1;
    for (let i = 0; i < 60 * 600 && !r.done; i++) {
      const s = r.update(1 / 60);
      maxSpeed = Math.max(maxSpeed, s.speed);
      if (s.atStation >= 0 && s.atStation !== last) {
        stops.push(s.atStation);
        last = s.atStation;
      }
    }
    return { r, stops, maxSpeed };
  };

  it('stops at every station on the way and finishes at the destination', () => {
    const { r, stops, maxSpeed } = run(['maidan', 'park-street', 'kalighat']);
    expect(r.done).toBe(true);
    expect(stops).toContain(1);
    expect(stops[stops.length - 1]).toBe(2);
    expect(maxSpeed).toBeLessThanOrEqual(24.5);
  });

  it('ends exactly at the destination platform', () => {
    const { r } = run(['esplanade', 'maidan']);
    const end = r.update(0);
    expect(end.pos[0]).toBeCloseTo(67, 1);
    expect(end.pos[2]).toBeCloseTo(108, 1);
    expect(end.pos[1]).toBeCloseTo(-9, 1);
  });

  it('runs a plausible time for a long trip', () => {
    const r = new Ride([
      'dakshineswar',
      'shyambazar',
      'esplanade',
      'maidan',
      'park-street',
      'kalighat',
      'kavi-subhash',
    ]);
    expect(r.estimatedSeconds).toBeGreaterThan(60);
    expect(r.estimatedSeconds).toBeLessThan(220);
  });
});
