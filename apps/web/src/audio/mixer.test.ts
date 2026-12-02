import { describe, expect, it } from 'vitest';
import { AudioMixer, DEFAULT_VOLUMES, MASTER_LEVEL, MIXER_STORAGE_KEY } from './mixer';
import { FakeAudioContext, MemoryStorage } from './testing/fakeAudio';

describe('AudioMixer', () => {
  it('starts with the default volumes', () => {
    const m = new AudioMixer(new MemoryStorage());
    for (const bus of ['music', 'ambience', 'voice', 'effects'] as const)
      expect(m.getBusVolume(bus)).toBe(DEFAULT_VOLUMES[bus]);
  });

  it('clamps volumes to 0..1 and ignores NaN', () => {
    const m = new AudioMixer(new MemoryStorage());
    m.setBusVolume('music', 3);
    expect(m.getBusVolume('music')).toBe(1);
    m.setBusVolume('music', -1);
    expect(m.getBusVolume('music')).toBe(0);
    m.setBusVolume('music', Number.NaN);
    expect(m.getBusVolume('music')).toBe(0);
  });

  it('persists volumes and restores them in a new mixer', () => {
    const store = new MemoryStorage();
    const a = new AudioMixer(store);
    a.setBusVolume('music', 0.25);
    a.setBusVolume('effects', 0.5);
    expect(JSON.parse(store.getItem(MIXER_STORAGE_KEY)!)).toMatchObject({
      music: 0.25,
      effects: 0.5,
    });
    const b = new AudioMixer(store);
    expect(b.getBusVolume('music')).toBe(0.25);
    expect(b.getBusVolume('effects')).toBe(0.5);
    expect(b.getBusVolume('ambience')).toBe(DEFAULT_VOLUMES.ambience);
  });

  it('survives corrupt or throwing storage', () => {
    const bad = new MemoryStorage();
    bad.setItem(MIXER_STORAGE_KEY, '{not json');
    expect(new AudioMixer(bad).getBusVolume('music')).toBe(DEFAULT_VOLUMES.music);
    const partial = new MemoryStorage();
    partial.setItem(MIXER_STORAGE_KEY, JSON.stringify({ music: 'loud', voice: 0.3 }));
    const p = new AudioMixer(partial);
    expect(p.getBusVolume('music')).toBe(DEFAULT_VOLUMES.music);
    expect(p.getBusVolume('voice')).toBe(0.3);
    const throwing = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    const t = new AudioMixer(throwing);
    expect(() => t.setBusVolume('music', 0.4)).not.toThrow();
    expect(t.getBusVolume('music')).toBe(0.4);
    expect(() => new AudioMixer(null).setBusVolume('music', 0.1)).not.toThrow();
  });

  it('builds the graph: bus -> master -> limiter -> destination, compressor on music only', () => {
    const ctx = new FakeAudioContext();
    const m = new AudioMixer(new MemoryStorage());
    m.attach(ctx.asContext);
    // 4 buses x (input + output) + master = 9 gains; 1 bus compressor + 1 limiter.
    expect(ctx.count('gain')).toBe(9);
    expect(ctx.count('compressor')).toBe(2);
    const music = m.bus('music') as never as { connections: { kind: string }[] };
    expect(music.connections[0]!.kind).toBe('compressor');
    const fx = m.bus('effects') as never as { connections: { kind: string }[] };
    expect(fx.connections[0]!.kind).toBe('gain');
    expect(m.busGain('music')).toBe(DEFAULT_VOLUMES.music);
    m.setBusVolume('music', 0.2);
    expect(m.busGain('music')).toBe(0.2);
  });

  it('master mute silences the master gain and restores it', () => {
    const ctx = new FakeAudioContext();
    const m = new AudioMixer(new MemoryStorage());
    m.attach(ctx.asContext);
    expect(m.toggleMute()).toBe(true);
    const gains = ctx.of<import('./testing/fakeAudio').FakeGain>('gain');
    expect(gains.some((g) => g.gain.value === 0 && g.gain.events.at(-1)?.type === 'target')).toBe(
      true,
    );
    expect(m.toggleMute()).toBe(false);
    expect(gains.some((g) => g.gain.value === MASTER_LEVEL)).toBe(true);
  });

  it('applies persisted volume when attaching late', () => {
    const store = new MemoryStorage();
    store.setItem(MIXER_STORAGE_KEY, JSON.stringify({ ambience: 0.1 }));
    const ctx = new FakeAudioContext();
    const m = new AudioMixer(store);
    m.attach(ctx.asContext);
    expect(m.busGain('ambience')).toBe(0.1);
    expect(() => new AudioMixer(store).bus('music')).toThrow();
  });
});
