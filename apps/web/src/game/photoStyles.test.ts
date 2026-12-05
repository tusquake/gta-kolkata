import { describe, expect, it } from 'vitest';
import {
  FILTER_DEFS,
  FRAME_DEFS,
  applyFilterToPixels,
  cssFilter,
  drawFrame,
  frameOverlayCss,
  isNeutral,
  nextIndex,
  tintOverlay,
  type Ctx2D,
} from './photoStyles';

describe('filters', () => {
  it('has the six requested looks with bilingual names and unique ids', () => {
    expect(FILTER_DEFS.map((f) => f.english)).toEqual([
      'Natural',
      'Sepia',
      'Noir',
      'Monsoon blue',
      'Golden hour',
      'Vivid Puja',
    ]);
    expect(new Set(FILTER_DEFS.map((f) => f.id)).size).toBe(FILTER_DEFS.length);
    for (const f of FILTER_DEFS) expect(f.bengali.length).toBeGreaterThan(0);
    expect(isNeutral(FILTER_DEFS[0]!.params)).toBe(true);
  });
  it('builds css filters', () => {
    expect(cssFilter(FILTER_DEFS[0]!.params)).toBe('none');
    expect(cssFilter(FILTER_DEFS[2]!.params)).toContain('grayscale(1)');
    expect(cssFilter(FILTER_DEFS[5]!.params)).toContain('saturate(1.7)');
  });
  it('previews tint only for tinted looks', () => {
    expect(tintOverlay(FILTER_DEFS[0]!.params)).toBeNull();
    expect(tintOverlay(FILTER_DEFS[3]!.params)).not.toBeNull();
  });
  it('pixel path: noir makes grey, monsoon pushes blue over red, neutral is a no-op', () => {
    const noir = FILTER_DEFS.find((f) => f.id === 'bw')!.params;
    const px = [200, 100, 50, 255];
    applyFilterToPixels(px, noir);
    expect(Math.abs(px[0]! - px[1]!)).toBeLessThan(3);
    expect(Math.abs(px[1]! - px[2]!)).toBeLessThan(3);
    expect(px[3]).toBe(255);
    const mon = FILTER_DEFS.find((f) => f.id === 'monsoon')!.params;
    const q = [120, 120, 120, 255];
    applyFilterToPixels(q, mon);
    expect(q[2]!).toBeGreaterThan(q[0]!);
    const n = [10, 20, 30, 255];
    applyFilterToPixels(n, FILTER_DEFS[0]!.params);
    expect(n).toEqual([10, 20, 30, 255]);
    const hot = [250, 250, 250, 255];
    applyFilterToPixels(hot, FILTER_DEFS.find((f) => f.id === 'puja')!.params);
    expect(Math.max(...hot.slice(0, 3))).toBeLessThanOrEqual(255);
  });
});

function recorder(): { g: Ctx2D; calls: string[] } {
  const calls: string[] = [];
  const g: Ctx2D = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 0,
    textAlign: 'left',
    font: '',
    fillRect: (...a) => void calls.push('fillRect:' + a.join(',')),
    strokeRect: (...a) => void calls.push('strokeRect:' + a.join(',')),
    fillText: (t) => void calls.push('text:' + t),
  };
  return { g, calls };
}

describe('frames', () => {
  it('lists four frames including none', () => {
    expect(FRAME_DEFS.map((f) => f.id).sort()).toEqual(['film', 'none', 'polaroid', 'postcard']);
  });
  it('none draws nothing; others draw and caption', () => {
    const n = recorder();
    drawFrame(n.g, 'none', 800, 600, 'serif');
    expect(n.calls).toEqual([]);
    for (const id of ['postcard', 'polaroid', 'film'] as const) {
      const r = recorder();
      drawFrame(r.g, id, 800, 600, 'serif');
      expect(r.calls.length).toBeGreaterThan(3);
    }
    const p = recorder();
    drawFrame(p.g, 'polaroid', 800, 600, 'serif');
    expect(p.calls.some((c) => c.startsWith('text:'))).toBe(true);
  });
  it('overlay css differs per frame', () => {
    const set = new Set(FRAME_DEFS.map((f) => frameOverlayCss(f.id)));
    expect(set.size).toBe(4);
  });
  it('wraps indices', () => {
    expect(nextIndex(0, -1, 4)).toBe(3);
    expect(nextIndex(3, 1, 4)).toBe(0);
  });
});
