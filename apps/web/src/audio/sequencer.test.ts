import { describe, expect, it } from 'vitest';
import { Sequencer, makeTempoCurve, type StepEvent } from './sequencer';

function setup(extra: Partial<ConstructorParameters<typeof Sequencer>[0]> = {}) {
  const clock = { currentTime: 0 };
  const events: StepEvent[] = [];
  const seq = new Sequencer({
    clock,
    bpm: 120, // sixteenth = 0.125 s
    loopSteps: 8,
    lookahead: 0.25,
    onStep: (e) => events.push(e),
    ...extra,
  });
  return { clock, events, seq };
}

describe('Sequencer', () => {
  it('schedules only steps inside the lookahead window, on the audio clock', () => {
    const { clock, events, seq } = setup();
    seq.start(0);
    expect(seq.tick()).toBe(2);
    expect(events.map((e) => e.time)).toEqual([0, 0.125]);
    expect(seq.tick()).toBe(0); // nothing new until the clock moves
    for (let t = 0.1; t <= 1; t += 0.1) {
      clock.currentTime = t;
      seq.tick();
    }
    const times = events.map((e) => e.time);
    expect(times[times.length - 1]!).toBeLessThan(1.25);
    for (let i = 1; i < times.length; i++) expect(times[i]! - times[i - 1]!).toBeCloseTo(0.125, 9);
  });

  it('wraps steps around the loop and counts loops', () => {
    const { clock, events, seq } = setup();
    seq.start(0);
    for (let t = 0; t <= 1.6; t += 0.1) {
      clock.currentTime = t;
      seq.tick();
    }
    const steps = events.map((e) => e.step);
    expect(steps.slice(0, 10)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 0, 1]);
    expect(events[8]!.loop).toBe(1);
    expect(events[8]!.absStep).toBe(8);
  });

  it('does nothing before start() and after stop()', () => {
    const { events, seq } = setup();
    expect(seq.tick()).toBe(0);
    seq.start(0);
    seq.tick();
    const n = events.length;
    seq.stop();
    expect(seq.tick()).toBe(0);
    expect(events.length).toBe(n);
  });

  it('applies tempo changes to the next unscheduled step', () => {
    const { clock, events, seq } = setup();
    seq.start(0);
    seq.tick();
    seq.setTempo(60); // sixteenth = 0.25 s
    for (let t = 0.1; t <= 1; t += 0.1) {
      clock.currentTime = t;
      seq.tick();
    }
    const last = events.slice(-3);
    expect(last[1]!.time - last[0]!.time).toBeCloseTo(0.25, 9);
    expect(last[0]!.bpm).toBe(60);
  });

  it('ramps tempo linearly over clock time', () => {
    const { clock, seq } = setup();
    seq.start(0);
    seq.rampTempo(60, 4);
    expect(seq.tempoAt(0)).toBe(120);
    expect(seq.tempoAt(2)).toBeCloseTo(90, 9);
    expect(seq.tempoAt(10)).toBe(60);
    clock.currentTime = 2;
    seq.rampTempo(180, 2); // starts from the tempo at "now"
    expect(seq.tempoAt(2)).toBeCloseTo(90, 9);
    expect(seq.tempoAt(4)).toBe(180);
  });

  it('delays swung off-beats and leaves on-beats alone', () => {
    const { clock, events, seq } = setup({ swing: 0.33, swingUnit: 2, loopSteps: 16 });
    seq.start(0);
    for (let t = 0.1; t <= 1; t += 0.1) {
      clock.currentTime = t;
      seq.tick();
    }
    const by = (n: number) => events.find((e) => e.step === n)!;
    expect(by(0).time).toBeCloseTo(0, 9);
    expect(by(2).time).toBeCloseTo(2 * 0.125 + 0.33 * 2 * 0.125, 9);
    expect(by(4).time).toBeCloseTo(4 * 0.125, 9);
    expect(by(1).time).toBeCloseTo(0.125, 9); // sixteenth between is untouched
  });

  it('follows a tempo curve across the loop', () => {
    const curve = makeTempoCurve(
      [
        [0, 60],
        [1, 120],
      ],
      4,
    );
    expect(curve(0)).toBe(60);
    expect(curve(2)).toBeCloseTo(90, 9);
    expect(curve(4)).toBe(120);
    expect(curve(99)).toBe(120);
    const { clock, events, seq } = setup({ loopSteps: 4, tempoCurve: curve });
    seq.start(0);
    for (let t = 0.1; t <= 0.4; t += 0.1) {
      clock.currentTime = t;
      seq.tick();
    }
    expect(events[0]!.bpm).toBe(60);
    expect(events[1]!.bpm).toBeGreaterThan(60);
  });

  it('resyncs after a long stall instead of replaying stale steps', () => {
    const { clock, events, seq } = setup();
    seq.start(0);
    seq.tick();
    const n = events.length;
    clock.currentTime = 600;
    seq.tick();
    expect(events.length - n).toBeLessThanOrEqual(3);
    expect(events[events.length - 1]!.time).toBeGreaterThanOrEqual(600);
  });
});
