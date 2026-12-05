import { describe, expect, it } from 'vitest';
import {
  HOSPITAL_ANCHORS,
  POLICE_ANCHORS,
  bustedFine,
  hospitalFee,
  nearestSite,
  resolveSite,
  type RouteLike,
} from './respawn';

describe('fines', () => {
  it('busted: 10% with a Rs 200 floor, never more than you have', () => {
    expect(bustedFine(5000)).toBe(500);
    expect(bustedFine(1000)).toBe(200);
    expect(bustedFine(150)).toBe(150);
    expect(bustedFine(0)).toBe(0);
    expect(bustedFine(-4)).toBe(0);
  });
  it('hospital: Rs 300 or half your money when that is less', () => {
    expect(hospitalFee(5000)).toBe(300);
    expect(hospitalFee(600)).toBe(300);
    expect(hospitalFee(400)).toBe(200);
    expect(hospitalFee(1)).toBe(0);
    expect(hospitalFee(0)).toBe(0);
  });
});

describe('sites', () => {
  it('finds the nearest site', () => {
    expect(nearestSite({ x: 62, z: 48 }, POLICE_ANCHORS).id).toBeDefined();
    const s = nearestSite({ x: -95, z: 38 }, HOSPITAL_ANCHORS);
    expect(s.id).toBe('hospital-shanti');
  });
  it('anchors have unique ids and Bengali names', () => {
    const all = [...POLICE_ANCHORS, ...HOSPITAL_ANCHORS];
    expect(new Set(all.map((s) => s.id)).size).toBe(all.length);
    all.forEach((s) => expect(s.bengali.length).toBeGreaterThan(0));
  });
  it('snaps a site to the pavement of the nearest closed route', () => {
    const line: RouteLike = {
      closed: true,
      length: 100,
      at: (s) => ({ x: s, y: 0, z: 10, nx: 0, nz: 1, half: 4 }),
    };
    const far: RouteLike = {
      closed: true,
      length: 100,
      at: (s) => ({ x: s, y: 0, z: 80, nx: 0, nz: 1, half: 4 }),
    };
    const open: RouteLike = { ...line, closed: false };
    const r = resolveSite({ id: 'a', english: 'A', bengali: 'অ', x: 50, z: 12 }, [far, open, line]);
    expect(r.z).toBeCloseTo(10 + 4 + 1.2);
    expect(Math.abs(r.x - 50)).toBeLessThanOrEqual(3);
  });
  it('leaves the site alone with no routes', () => {
    const s = { id: 'a', english: 'A', bengali: 'অ', x: 1, z: 2 };
    expect(resolveSite(s, [])).toEqual(s);
  });
});
