import { describe, expect, it } from 'vitest';
import { pickVoice, planSyllables, voiceFor, voiceGain } from './voice';

describe('voice', () => {
  it('plans increasing syllable times for a line', () => {
    const p = planSyllables('Ki khobor dada, bhalo to?', voiceFor('taxi-dada', 'x'));
    expect(p.length).toBeGreaterThan(5);
    for (let i = 1; i < p.length; i++) expect(p[i]!.t).toBeGreaterThan(p[i - 1]!.t);
    expect(p.every((s) => s.f1 > 200 && s.f2 > s.f1)).toBe(true);
  });
  it('gives stable per-speaker pitch and distinct voices', () => {
    expect(voiceFor(undefined, 'ped-1')).toEqual(voiceFor(undefined, 'ped-1'));
    expect(voiceFor('thakuma', '').pitch).toBeGreaterThan(voiceFor('idol-maker', '').pitch);
  });
  it('fades with distance', () => {
    expect(voiceGain(1)).toBe(1);
    expect(voiceGain(15)).toBeGreaterThan(voiceGain(25));
    expect(voiceGain(40)).toBe(0);
  });
});

describe('pickVoice', () => {
  const voices = [{ lang: 'en-US' }, { lang: 'hi-IN' }, { lang: 'bn_BD' }];
  it('picks by language prefix, tolerating underscores', () => {
    expect(pickVoice(voices, 'hi')).toBe(voices[1]);
    expect(pickVoice(voices, 'bn')).toBe(voices[2]);
    expect(pickVoice(voices, 'ta')).toBeNull();
  });
});
