import { describe, expect, it } from 'vitest';
import dialogues from '../dialogue/dialogues.json';
import hindi from '../dialogue/dialoguesHi.json';
import { BUSK_PHRASE_SECONDS, buskPhrase } from '../audio/busk';
import {
  BUSK_RANGE,
  HAWKERS,
  PERFORMERS,
  audienceSeats,
  audienceSize,
  buskVolume,
  hawkContext,
  isActive,
  nextCallDelay,
  performerSlots,
  snapToStalls,
} from './streetShows';

describe('street show schedule', () => {
  it('has six hawkers and three performers, with the named performer spots', () => {
    expect(HAWKERS).toHaveLength(6);
    expect(new Set(HAWKERS.map((h) => h.kind)).size).toBe(6);
    expect(PERFORMERS.map((p) => p.kind)).toEqual(['dhak', 'baul', 'mime']);
    expect(PERFORMERS[0]!.members).toBe(2);
    expect(new Set([...HAWKERS, ...PERFORMERS].map((s) => s.id)).size).toBe(9);
  });

  it('works by the hour, including windows that wrap past midnight', () => {
    const dhak = PERFORMERS[0]!;
    expect(isActive(dhak, 18)).toBe(true);
    expect(isActive(dhak, 9)).toBe(false);
    expect(isActive(dhak, 22)).toBe(false);
    expect(isActive({ from: 20, to: 4 }, 23)).toBe(true);
    expect(isActive({ from: 20, to: 4 }, 3)).toBe(true);
    expect(isActive({ from: 20, to: 4 }, 12)).toBe(false);
    expect(isActive({ from: 6, to: 10 }, 30)).toBe(true);
  });

  it('gives every hawker three or four call lines in Bengali with Hindi entries', () => {
    const lines = dialogues as { id: string; context: string }[];
    const table = hindi as Record<string, unknown>;
    for (const h of HAWKERS) {
      const mine = lines.filter((l) => l.context === hawkContext(h.kind));
      expect(mine.length, h.kind).toBeGreaterThanOrEqual(3);
      expect(mine.length, h.kind).toBeLessThanOrEqual(4);
      for (const l of mine) expect(table[l.id], l.id).toBeDefined();
    }
    const d = nextCallDelay(() => 0);
    expect(d).toBeGreaterThanOrEqual(12);
    expect(nextCallDelay(() => 0.999)).toBeLessThan(23);
  });
});

describe('placement', () => {
  const stalls = [
    { x: 0, z: 0 },
    { x: 5, z: 0 },
    { x: 500, z: 500 },
  ];

  it('snaps anchors onto distinct stalls and falls back to the anchor', () => {
    const out = snapToStalls(
      [
        { x: 1, z: 0 },
        { x: 1, z: 1 },
        { x: -900, z: 900 },
      ],
      stalls,
    );
    expect(out[0]!.x).toBeCloseTo(2.6);
    expect(out[1]).toEqual({ x: 7.6, z: 0 });
    expect(out[2]).toEqual({ x: -900, z: 900 });
  });

  it('seats three to five listeners facing the performers', () => {
    for (const r of [0, 0.4, 0.99]) {
      const n = audienceSize(() => r);
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(5);
    }
    const c = { x: 10, z: 10 };
    const seats = audienceSeats(c, 5, 0.5, () => 0.5);
    expect(seats).toHaveLength(5);
    for (const s of seats) {
      expect(Math.hypot(s.x - c.x, s.z - c.z)).toBeGreaterThan(2.3);
      expect(Math.hypot(s.x - c.x, s.z - c.z)).toBeLessThan(3.5);
      expect(Math.sin(s.yaw) * (c.x - s.x) + Math.cos(s.yaw) * (c.z - s.z)).toBeGreaterThan(0);
    }
    expect(performerSlots(c, 2).map((p) => p.x)).toEqual([9.2, 10.8]);
    expect(performerSlots(c, 1)).toEqual([c]);
  });
});

describe('sound', () => {
  it('plays only within 20 m and gets quieter with distance', () => {
    expect(buskVolume(0)).toBe(1);
    expect(buskVolume(10)).toBeLessThan(buskVolume(5));
    expect(buskVolume(BUSK_RANGE)).toBe(0);
    expect(buskVolume(50)).toBe(0);
    expect(buskVolume(NaN)).toBe(0);
  });

  it('has a phrase for each busker that fits its length and uses the right instruments', () => {
    for (const kind of ['dhak', 'baul', 'mime'] as const) {
      const p = buskPhrase(kind);
      expect(p.length).toBeGreaterThan(6);
      for (const n of p) {
        expect(n.t).toBeGreaterThanOrEqual(0);
        expect(n.t).toBeLessThan(BUSK_PHRASE_SECONDS);
        expect(n.vel).toBeGreaterThan(0);
      }
    }
    expect(buskPhrase('dhak').some((n) => n.inst === 'dhak')).toBe(true);
    expect(buskPhrase('dhak').some((n) => n.inst === 'kashor')).toBe(true);
    expect(buskPhrase('baul').every((n) => n.inst === 'ektara' && n.freq! > 100)).toBe(true);
  });
});
