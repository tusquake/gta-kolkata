import { describe, expect, it } from 'vitest';
import { CAPTIONS, CaptionQueue, MAX_VISIBLE, captionText } from './captions';

const on = (): CaptionQueue => {
  const q = new CaptionQueue();
  q.setEnabled(true);
  return q;
};

describe('CaptionQueue', () => {
  it('shows nothing while the setting is off', () => {
    const q = new CaptionQueue();
    expect(q.offer('horn', 1, 0)).toBe(false);
    expect(q.active(0)).toHaveLength(0);
  });
  it('only captions sounds near the player', () => {
    const q = on();
    expect(q.offer('horn', 200, 0)).toBe(false);
    expect(q.offer('horn', 10, 0)).toBe(true);
    expect(q.offer('thunder', 3000, 0)).toBe(true);
  });
  it('throttles repeats by cooldown and expires by ttl', () => {
    const q = on();
    expect(q.offer('horn', 5, 0)).toBe(true);
    expect(q.offer('horn', 5, 1)).toBe(false);
    expect(q.active(1)).toHaveLength(1);
    expect(q.active(CAPTIONS.horn.ttl + 0.1)).toHaveLength(0);
    expect(q.offer('horn', 5, 3)).toBe(true);
  });
  it('keeps at most MAX_VISIBLE and drops low priority first', () => {
    const q = on();
    q.offer('conch', 5, 0);
    q.offer('ulu', 5, 0.1);
    q.offer('temple-bell', 5, 0.2);
    expect(q.active(0.3)).toHaveLength(MAX_VISIBLE);
    expect(q.offer('siren', 5, 0.4)).toBe(true); // urgent displaces a background sound
    const ids = q.active(0.5).map((c) => c.id);
    expect(ids).toContain('siren');
    expect(ids).toHaveLength(MAX_VISIBLE);
    // Everything now outranks a splash: refused.
    q.offer('crash', 5, 0.6);
    q.offer('steps-behind', 5, 0.65);
    expect(q.offer('splash', 5, 0.7)).toBe(false);
  });
  it('turning it off clears the screen', () => {
    const q = on();
    q.offer('siren', 5, 0);
    q.setEnabled(false);
    expect(q.active(0.1)).toHaveLength(0);
  });
  it('captions are bilingual', () => {
    const q = on();
    q.offer('horn', 1, 0);
    expect(captionText(q.active(0)[0]!)).toBe('[হর্ন · Horn]');
  });
});
