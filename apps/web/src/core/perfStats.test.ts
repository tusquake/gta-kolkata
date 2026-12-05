import { describe, expect, it } from 'vitest';
import { FrameStatsTracker, RingBuffer, formatReport, frameClass, percentile } from './perfStats';

describe('RingBuffer', () => {
  it('keeps the newest values, oldest first, and ignores NaN', () => {
    const r = new RingBuffer(3);
    [1, 2].forEach((v) => r.push(v));
    expect(r.values()).toEqual([1, 2]);
    [3, 4, 5].forEach((v) => r.push(v));
    r.push(NaN);
    expect(r.values()).toEqual([3, 4, 5]);
    expect(r.size).toBe(3);
    r.clear();
    expect(r.values()).toEqual([]);
  });
});

describe('percentile', () => {
  it('uses nearest rank', () => {
    const v = Array.from({ length: 100 }, (_, i) => i + 1);
    expect(percentile(v, 95)).toBe(95);
    expect(percentile(v, 100)).toBe(100);
    expect(percentile([5], 95)).toBe(5);
    expect(percentile([], 95)).toBe(0);
  });
});

describe('FrameStatsTracker', () => {
  it('computes avg, p95, max and fps', () => {
    const t = new FrameStatsTracker(100);
    for (let i = 0; i < 95; i++) t.add(10);
    for (let i = 0; i < 5; i++) t.add(50);
    const s = t.stats();
    expect(s.samples).toBe(100);
    expect(s.avgMs).toBeCloseTo(12);
    expect(s.p95Ms).toBe(10);
    expect(s.maxMs).toBe(50);
    expect(s.fps).toBeCloseTo(1000 / 12);
    expect(s.low1Fps).toBeCloseTo(20);
  });
  it('is zeroed when empty and drops negative samples', () => {
    const t = new FrameStatsTracker();
    t.add(-1);
    expect(t.stats()).toMatchObject({ samples: 0, fps: 0 });
  });
});

describe('report and classes', () => {
  it('formats a readable report with n/a heap', () => {
    const t = new FrameStatsTracker();
    t.add(16);
    const txt = formatReport(
      {
        frame: t.stats(),
        drawCalls: 5,
        triangles: 99,
        geometries: 3,
        textures: 2,
        chunks: 9,
        pedestrians: 4,
        vehicles: 2,
        heapMB: null,
        quality: 'high',
      },
      new Date('2026-01-01T00:00:00Z'),
    );
    expect(txt).toContain('Draw calls 5');
    expect(txt).toContain('JS heap n/a');
    expect(txt).toContain('2026-01-01');
  });
  it('classifies frame times', () => {
    expect(frameClass(16)).toBe('good');
    expect(frameClass(30)).toBe('ok');
    expect(frameClass(80)).toBe('bad');
  });
});
