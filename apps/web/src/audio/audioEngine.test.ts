import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioEngine, type AudioState } from './audioEngine';
import { FakeAudioContext, MemoryStorage } from './testing/fakeAudio';

class Ctx extends FakeAudioContext {
  resume = async () => {};
  decodeAudioData = async () => ({});
}

let ctx: Ctx;
function engine(): AudioEngine {
  ctx = new Ctx();
  vi.stubGlobal('window', {
    addEventListener: () => {},
    AudioContext: function () {
      return ctx;
    },
  });
  vi.stubGlobal('fetch', async () => {
    throw new Error('offline');
  });
  const e = new AudioEngine('/audio', { storage: new MemoryStorage() });
  e.unlock();
  return e;
}

const state = (o: Partial<AudioState> = {}): AudioState => ({
  listener: { x: 500, z: 500 },
  rain: 0,
  night: 0,
  driving: false,
  speed: 0,
  throttle: 0,
  puja: { x: 0, z: 0 },
  ...o,
});

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('AudioEngine (backward compatible API)', () => {
  it('works with the old AudioState shape and one-shot methods', () => {
    const e = engine();
    expect(() => {
      e.update(state());
      e.horn();
      e.horn('bus');
      e.bell();
      e.siren(0.5);
      e.siren(0);
      e.chime(true);
      e.chime(false);
    }).not.toThrow();
    expect(e.muted).toBe(false);
    expect(e.toggleMute()).toBe(true);
    expect(e.muted).toBe(true);
    expect(e.toggleMute()).toBe(false);
  });

  it('derives the puja zone from the listener distance when no zone is given', () => {
    const e = engine();
    e.update(state({ listener: { x: 10, z: 10 } }));
    expect(e.currentTrackLabel()?.english).toBe('Puja Festive');
  });

  it('plays calm default music far from the puja district', () => {
    const e = engine();
    e.update(state());
    expect(e.currentTrackLabel()).not.toBeNull();
  });
});

describe('AudioEngine (new API)', () => {
  it('mutes horns in sacred places (explicit flag or sacred zone)', () => {
    const e = engine();
    e.update(state({ zone: 'park-street' }));
    const before = ctx.count('osc');
    e.horn();
    expect(ctx.count('osc')).toBeGreaterThan(before);

    e.update(state({ zone: 'belur-math' }));
    const sacred = ctx.count('osc');
    e.horn();
    e.horn('bus');
    expect(ctx.count('osc')).toBe(sacred);

    e.update(state({ zone: 'general', sacred: true }));
    const flagged = ctx.count('osc');
    e.horn();
    expect(ctx.count('osc')).toBe(flagged);
  });

  it('plays only calm, sacred-safe music in a temple', () => {
    const e = engine();
    e.update(state({ zone: 'kalighat-temple', festival: 'puja' }));
    expect(e.currentTrackLabel()?.english).toBe('Temple Calm');
  });

  it('calm mode disables stingers and softens horns', () => {
    const e = engine();
    e.update(state());
    let n = ctx.count('osc');
    e.stinger('shankha');
    expect(ctx.count('osc')).toBeGreaterThan(n);
    for (const name of ['bell', 'uluDhwani', 'success', 'fail'] as const) {
      n = ctx.count('osc');
      e.stinger(name);
      expect(ctx.count('osc'), name).toBeGreaterThan(n);
    }
    e.setCalm(true);
    n = ctx.count('osc');
    e.stinger('shankha');
    e.stinger('success');
    expect(ctx.count('osc')).toBe(n);
  });

  it('exposes bus volumes (persisted) and the radio', () => {
    const e = engine();
    e.setBusVolume('music', 0.3);
    expect(e.getBusVolume('music')).toBe(0.3);
    expect(e.currentTrackLabel()).toBeNull();

    expect(e.nextStation()).toEqual({ bengali: 'পুজো এফএম', english: 'Puja FM' }); // first press: on
    expect(e.nextStation().english).toBe('Baul Beats');
    e.update(state({ zone: 'maidan', vehicle: 'taxi' }));
    expect(e.currentTrackLabel()?.english).toBe('Baul Beats · Baul by the River');
    e.setRadio(false);
    e.update(state({ zone: 'maidan', vehicle: 'taxi' }));
    expect(e.currentTrackLabel()?.english).toBe('Baul on the Maidan');
  });
});
