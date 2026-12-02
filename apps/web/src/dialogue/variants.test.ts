import { describe, expect, it } from 'vitest';
import { generateVariants } from './variants';

describe('generated dialogue variety', () => {
  const v = generateVariants();
  it('has hundreds of lines for the busiest triggers', () => {
    const n = (c: string) => v.filter((l) => l.context === c).length;
    expect(n('player-near-npc')).toBeGreaterThan(300);
    expect(n('horn-honked')).toBeGreaterThan(100);
    expect(n('near-chai-stall')).toBeGreaterThan(15);
  });
  it('uses unique ids and non-empty Bengali, romanised and English text', () => {
    expect(new Set(v.map((l) => l.id)).size).toBe(v.length);
    for (const l of v) {
      expect(l.bengaliScript && l.romanised && l.englishMeaning).toBeTruthy();
      expect(l.reviewed).toBe(false);
    }
  });
});
