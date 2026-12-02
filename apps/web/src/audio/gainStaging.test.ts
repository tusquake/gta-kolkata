import { describe, expect, it } from 'vitest';
import { makeNoiseBuffer } from './instruments';
import { FakeAudioContext, FakeGain } from './testing/fakeAudio';
import { SynthTrack } from './trackPlayer';
import { TRACKS, trackDurationSec } from './tracks';

/**
 * Rough gain-staging check without hearing anything: sum the envelope peaks of all notes that
 * overlap in time (worst case, ignoring filters and phase). The music bus compressor and the
 * master limiter handle the rest, but the raw sum should stay well under full scale.
 */
describe('music gain staging', () => {
  it('keeps the worst-case overlapping envelope sum below 1.0 for every track', () => {
    for (const def of Object.values(TRACKS)) {
      const ctx = new FakeAudioContext();
      const out = ctx.createGain();
      const track = new SynthTrack(
        def,
        {
          ctx: ctx.asContext,
          out: out as unknown as AudioNode,
          noise: makeNoiseBuffer(ctx.asContext),
        },
        ctx,
      );
      track.start();
      const dur = Math.min(trackDurationSec(def), 40);
      for (let t = 0; t < dur; t += 0.05) {
        ctx.currentTime = t;
        track.tick();
      }
      const spans: { a: number; b: number; peak: number }[] = [];
      for (const g of ctx.of<FakeGain>('gain')) {
        if (g === (out as unknown as FakeGain) || !g.connections.includes(out as never)) continue;
        const ev = g.gain.events;
        if (ev.length < 3) continue;
        const peak = Math.max(...ev.map((e) => e.value));
        spans.push({ a: ev[0]!.time, b: ev[ev.length - 1]!.time, peak });
      }
      expect(spans.length, def.id).toBeGreaterThan(0);
      let worst = 0;
      for (const s of spans) {
        const sum = spans
          .filter((o) => o.a <= s.a && o.b > s.a)
          .reduce((acc, o) => acc + o.peak, 0);
        worst = Math.max(worst, sum);
      }
      expect(worst, `${def.id} worst overlap ${worst.toFixed(2)}`).toBeLessThan(1);
    }
  });
});
