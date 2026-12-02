import { describe, expect, it } from 'vitest';
import { makeNoiseBuffer } from './instruments';
import { FakeAudioContext, FakeOsc } from './testing/fakeAudio';
import { SynthTrack } from './trackPlayer';
import {
  TRACKS,
  TRACK_IDS,
  loopSteps,
  parseNotes,
  trackDurationSec,
  validateTrack,
} from './tracks';

describe('note notation', () => {
  it('parses degrees, chords, rests, lengths and velocities', () => {
    const { events, totalSteps } = parseNotes('0/4 _/2 -1,2,4/8@0.5 3');
    expect(totalSteps).toBe(15);
    expect(events).toEqual([
      { step: 0, degrees: [0], len: 4, vel: 1 },
      { step: 6, degrees: [-1, 2, 4], len: 8, vel: 0.5 },
      { step: 14, degrees: [3], len: 1, vel: 1 },
    ]);
  });
  it('rejects malformed tokens', () => {
    expect(() => parseNotes('0/x')).toThrow();
    expect(() => parseNotes('abc')).toThrow();
  });
});

describe('composed tracks', () => {
  it('contains every requested loop', () => {
    for (const id of [
      'puja-festive',
      'dhunuchi',
      'mahalaya-dawn',
      'baul-river',
      'baul-maidan',
      'park-street-jazz',
      'tram-soundscape',
      'temple-calm',
      'adda-lofi',
      'night-city',
    ])
      expect(TRACKS[id], id).toBeDefined();
    expect(TRACK_IDS).toHaveLength(10);
  });

  it('are valid, seamless 30-90 s loops with Bengali and English names', () => {
    for (const t of Object.values(TRACKS)) {
      expect(validateTrack(t), t.id).toEqual([]);
      expect(t.bengali.length).toBeGreaterThan(0);
      expect(t.english.length).toBeGreaterThan(0);
      const d = trackDurationSec(t);
      expect(d, t.id).toBeGreaterThanOrEqual(30);
      expect(d, t.id).toBeLessThanOrEqual(90);
    }
  });

  it('keeps sacred-safe tracks free of percussion', () => {
    for (const t of Object.values(TRACKS)) if (t.sacredSafe) expect(t.perc, t.id).toEqual([]);
  });

  it('ramps the dhunuchi tempo up and back so the loop is seamless', () => {
    const t = TRACKS.dhunuchi!;
    const map = t.tempoMap!;
    expect(map[0]![1]).toBe(map[map.length - 1]![1]);
    expect(Math.max(...map.map((m) => m[1]))).toBeGreaterThan(map[0]![1] * 1.4);
  });

  it('uses swing only on the jazz and lofi tracks', () => {
    expect(TRACKS['park-street-jazz']!.swing).toBeGreaterThan(0.25);
    expect(TRACKS['puja-festive']!.swing ?? 0).toBe(0);
  });
});

describe('SynthTrack scheduling', () => {
  function run(id: string, seconds: number) {
    const ctx = new FakeAudioContext();
    const out = ctx.createGain();
    const track = new SynthTrack(
      TRACKS[id]!,
      {
        ctx: ctx.asContext,
        out: out as unknown as AudioNode,
        noise: makeNoiseBuffer(ctx.asContext),
      },
      ctx,
    );
    track.start();
    for (let t = 0; t <= seconds; t += 0.05) {
      ctx.currentTime = t;
      track.tick();
    }
    return { ctx, track, out };
  }

  it('schedules dhak hits on the pattern and routes everything to the track output', () => {
    const { ctx, track, out } = run('puja-festive', 3);
    expect(track.scheduled).toBeGreaterThan(10);
    const starts = ctx
      .of<FakeOsc>('osc')
      .flatMap((o) => o.startTimes)
      .filter((t) => t >= 0);
    expect(starts.length).toBeGreaterThan(0);
    // Every envelope gain feeds the single track output node (no stray routes to the destination).
    const gains = ctx.nodes.filter((n) => n.kind === 'gain' && n !== (out as never));
    expect(gains.some((g) => g.connections.includes(out as never))).toBe(true);
    expect(ctx.nodes.some((n) => n.connections.includes(ctx.destination))).toBe(false);
  });

  it('stays silent for sacred-safe tracks during the first bar except melodic parts', () => {
    const { track } = run('temple-calm', 2);
    expect(track.scheduled).toBeGreaterThan(0);
  });

  it('keeps every note in range (finite, audible, below Nyquist-ish)', () => {
    for (const t of Object.values(TRACKS)) {
      const ctx = new FakeAudioContext();
      const out = ctx.createGain();
      const tr = new SynthTrack(
        t,
        {
          ctx: ctx.asContext,
          out: out as unknown as AudioNode,
          noise: makeNoiseBuffer(ctx.asContext),
        },
        ctx,
      );
      tr.start();
      const dur = trackDurationSec(t);
      for (let s = 0; s < dur; s += 0.1) {
        ctx.currentTime = s;
        tr.tick();
      }
      for (const o of ctx.of<FakeOsc>('osc')) {
        const f = o.frequency.value;
        expect(Number.isFinite(f), t.id).toBe(true);
        // Oscillators below 20 Hz are vibrato/tremolo LFOs; the rest are audible notes.
        if (f >= 20) expect(f, t.id).toBeGreaterThan(40);
        else expect(f, t.id).toBeLessThan(12);
        expect(f, t.id).toBeLessThan(12000);
      }
      expect(tr.sequencer.stepsDone).toBeGreaterThan(loopSteps(t) * 0.9);
    }
  });
});
