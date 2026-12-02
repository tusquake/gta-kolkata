/** Lookahead step sequencer driven by an audio clock. No Web Audio dependency, so it is testable. */

export interface Clock {
  readonly currentTime: number;
}

export interface StepEvent {
  /** Step inside the loop, 0 .. loopSteps-1. */
  step: number;
  /** Steps since start (keeps counting across loops). */
  absStep: number;
  /** Completed loops. */
  loop: number;
  /** Audio-clock time the step should sound at (swing included). */
  time: number;
  /** Nominal step length in seconds at this tempo. */
  stepDur: number;
  bpm: number;
}

export interface SequencerOptions {
  clock: Clock;
  bpm: number;
  loopSteps: number;
  onStep: (e: StepEvent) => void;
  /** Steps per beat; 4 = sixteenth notes. */
  stepsPerBeat?: number;
  /** Seconds scheduled ahead of the clock on every tick. */
  lookahead?: number;
  /** 0 straight .. 0.33 triplet swing; delays the off-beat of every `swingUnit` pair. */
  swing?: number;
  /** Swing grid in steps (2 = swing the eighth notes of a sixteenth grid). */
  swingUnit?: number;
  /** Optional tempo map: bpm as a function of the (fractional) step inside the loop. */
  tempoCurve?: (loopPosition: number) => number;
}

export class Sequencer {
  private readonly clock: Clock;
  private readonly onStep: (e: StepEvent) => void;
  private readonly stepsPerBeat: number;
  private readonly lookahead: number;
  private readonly swingUnit: number;
  loopSteps: number;
  swing: number;
  private baseBpm: number;
  private ramp: { from: number; to: number; t0: number; t1: number } | null = null;
  private curve: ((p: number) => number) | null;
  private nextTime = 0;
  private absStep = 0;
  private active = false;

  constructor(o: SequencerOptions) {
    this.clock = o.clock;
    this.onStep = o.onStep;
    this.baseBpm = o.bpm;
    this.loopSteps = o.loopSteps;
    this.stepsPerBeat = o.stepsPerBeat ?? 4;
    this.lookahead = o.lookahead ?? 0.25;
    this.swing = o.swing ?? 0;
    this.swingUnit = o.swingUnit ?? 2;
    this.curve = o.tempoCurve ?? null;
  }

  get running(): boolean {
    return this.active;
  }

  get stepsDone(): number {
    return this.absStep;
  }

  start(delay = 0.05): void {
    this.active = true;
    this.absStep = 0;
    this.nextTime = this.clock.currentTime + delay;
  }

  stop(): void {
    this.active = false;
  }

  setTempo(bpm: number): void {
    this.baseBpm = bpm;
    this.ramp = null;
  }

  /** Linear tempo change over `seconds` of clock time, starting from the current tempo. */
  rampTempo(toBpm: number, seconds: number): void {
    const now = this.clock.currentTime;
    this.ramp = { from: this.tempoAt(now), to: toBpm, t0: now, t1: now + Math.max(0.001, seconds) };
  }

  setTempoCurve(fn: ((p: number) => number) | null): void {
    this.curve = fn;
  }

  /** Tempo without a tempo curve, at a clock time. */
  tempoAt(time: number): number {
    const r = this.ramp;
    if (!r) return this.baseBpm;
    if (time >= r.t1) return r.to;
    if (time <= r.t0) return r.from;
    return r.from + ((r.to - r.from) * (time - r.t0)) / (r.t1 - r.t0);
  }

  /** Schedules every step that falls inside the lookahead window. Returns how many. */
  tick(): number {
    if (!this.active) return 0;
    const now = this.clock.currentTime;
    // Suspended tab or long stall: resync instead of firing a burst of stale steps.
    if (this.nextTime < now - 1) this.nextTime = now + 0.05;
    let count = 0;
    while (this.nextTime < now + this.lookahead && count < 64) {
      const step = this.absStep % this.loopSteps;
      const bpm = Math.max(20, this.curve ? this.curve(step) : this.tempoAt(this.nextTime));
      const stepDur = 60 / bpm / this.stepsPerBeat;
      const u = this.swingUnit;
      const swung = step % (2 * u) === u ? this.swing * u * stepDur : 0;
      this.onStep({
        step,
        absStep: this.absStep,
        loop: Math.floor(this.absStep / this.loopSteps),
        time: this.nextTime + swung,
        stepDur,
        bpm,
      });
      this.absStep++;
      this.nextTime += stepDur;
      count++;
    }
    return count;
  }
}

/** Piecewise-linear tempo map from [bar, bpm] anchors; `stepsPerBar` converts steps to bars. */
export function makeTempoCurve(
  map: ReadonlyArray<readonly [number, number]>,
  stepsPerBar = 16,
): (loopStep: number) => number {
  return (loopStep) => {
    const bar = loopStep / stepsPerBar;
    const first = map[0];
    if (!first) return 100;
    if (bar <= first[0]) return first[1];
    for (let i = 1; i < map.length; i++) {
      const a = map[i - 1]!;
      const b = map[i]!;
      if (bar <= b[0]) return a[1] + ((b[1] - a[1]) * (bar - a[0])) / Math.max(1e-6, b[0] - a[0]);
    }
    return map[map.length - 1]![1];
  };
}
