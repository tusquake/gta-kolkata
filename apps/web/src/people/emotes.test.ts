import { describe, expect, it } from 'vitest';
import {
  EMOTE_SECONDS,
  MAX_REACTORS,
  REACT_RADIUS,
  WHEEL_EMOTES,
  emoteForKey,
  emotePose,
  pickReactors,
  replyTo,
  type EmoteName,
} from './emotes';

const all = Object.keys(EMOTE_SECONDS) as EmoteName[];

describe('emote table', () => {
  it('has four wheel emotes mapped to keys 1-4', () => {
    expect(WHEEL_EMOTES.map((e) => e.id)).toEqual(['wave', 'namaste', 'dance', 'shrug']);
    expect(emoteForKey(3)?.id).toBe('dance');
    expect(emoteForKey(0)).toBeNull();
    expect(emoteForKey(5)).toBeNull();
    for (const e of WHEEL_EMOTES) expect(e.seconds).toBe(EMOTE_SECONDS[e.id]);
  });

  it('gives finite, neutral-at-the-edges poses and ends finite emotes', () => {
    for (const name of all) {
      const dur = Math.min(EMOTE_SECONDS[name], 8);
      for (let t = 0; t < dur; t += 0.1) {
        const p = emotePose(name, t)!;
        expect(p, `${name}@${t}`).not.toBeNull();
        for (const v of Object.values(p)) expect(Number.isFinite(v)).toBe(true);
      }
      const start = emotePose(name, 0)!;
      expect(start.shoulderRx).toBeCloseTo(0, 5);
    }
    expect(emotePose('wave', EMOTE_SECONDS.wave + 0.01)).toBeNull();
    expect(emotePose('drum', 500)).not.toBeNull();
  });

  it('raises the right arm for a wave and both hands together for namaste', () => {
    expect(emotePose('wave', 1)!.shoulderRx).toBeLessThan(-1.5);
    const n = emotePose('namaste', 1)!;
    expect(n.shoulderLx).toBeLessThan(-0.5);
    expect(n.shoulderRx).toBeLessThan(-0.5);
  });
});

describe('pedestrian reactions', () => {
  const crowd = [
    { id: 'a', distance: 2 },
    { id: 'b', distance: 5 },
    { id: 'c', distance: 8 },
    { id: 'd', distance: 8.5 },
    { id: 'far', distance: 30 },
    { id: 'busy', distance: 1, busy: true },
  ];

  it('answers wave with wave and namaste with namaste, never a shrug', () => {
    expect(replyTo('wave')).toBe('wave');
    expect(replyTo('namaste')).toBe('namaste');
    expect(replyTo('shrug')).toBeNull();
    expect(pickReactors('shrug', crowd, () => 0)).toEqual([]);
    expect(pickReactors('namaste', crowd, () => 0).every((r) => r.emote === 'namaste')).toBe(true);
  });

  it('picks at most three, nearest first, skipping the far and the busy', () => {
    const r = pickReactors('wave', crowd, () => 0);
    expect(r.map((x) => x.id)).toEqual(['a', 'b', 'c']);
    expect(r.length).toBeLessThanOrEqual(MAX_REACTORS);
    expect(pickReactors('wave', [{ id: 'x', distance: REACT_RADIUS + 1 }], () => 0)).toEqual([]);
  });

  it('is probabilistic: nobody reacts when the dice are high', () => {
    expect(pickReactors('wave', crowd, () => 0.99)).toEqual([]);
  });
});
