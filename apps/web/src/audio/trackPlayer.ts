import { MEL, PERC, type SynthEnv } from './instruments';
import { Sequencer, makeTempoCurve, type Clock, type StepEvent } from './sequencer';
import { SCALES, midiToHz, noteHz } from './scales';
import {
  STEPS_PER_BAR,
  cleanPattern,
  loopSteps,
  parseNotes,
  type NoteEvent,
  type TrackDef,
} from './tracks';

interface PercRuntime {
  fn: (typeof PERC)[keyof typeof PERC];
  chars: string;
  gain: number;
}

interface MelRuntime {
  fn: (typeof MEL)[keyof typeof MEL];
  byStep: Map<number, NoteEvent[]>;
  gain: number;
  oct: number;
}

/** Plays one TrackDef: owns a Sequencer and routes steps to instruments. */
export class SynthTrack {
  readonly sequencer: Sequencer;
  private readonly perc: PercRuntime[];
  private readonly mel: MelRuntime[];
  private readonly scale: readonly number[];
  private readonly rootHz: number;
  /** Notes scheduled so far (for tests and diagnostics). */
  scheduled = 0;
  /** Set to true to skip percussion (e.g. a future sacred-lite mode). */
  muteDrums = false;

  constructor(
    private readonly def: TrackDef,
    private readonly env: SynthEnv,
    clock: Clock,
  ) {
    this.scale = SCALES[def.mode];
    this.rootHz = midiToHz(def.rootMidi);
    this.perc = def.perc.map((p) => ({
      fn: PERC[p.inst],
      chars: cleanPattern(p.pattern),
      gain: p.gain ?? 1,
    }));
    this.mel = def.mel.map((m) => {
      const byStep = new Map<number, NoteEvent[]>();
      for (const ev of parseNotes(m.notes).events) {
        const list = byStep.get(ev.step) ?? [];
        list.push(ev);
        byStep.set(ev.step, list);
      }
      return { fn: MEL[m.inst], byStep, gain: m.gain ?? 1, oct: m.oct ?? 0 };
    });
    this.sequencer = new Sequencer({
      clock,
      bpm: def.bpm,
      loopSteps: loopSteps(def),
      swing: def.swing ?? 0,
      lookahead: 0.3,
      tempoCurve: def.tempoMap ? makeTempoCurve(def.tempoMap, STEPS_PER_BAR) : undefined,
      onStep: (e) => this.onStep(e),
    });
  }

  start(): void {
    this.sequencer.start();
  }

  stop(): void {
    this.sequencer.stop();
  }

  tick(): void {
    this.sequencer.tick();
  }

  private onStep(e: StepEvent): void {
    if (!this.muteDrums) {
      for (const p of this.perc) {
        const c = p.chars[e.step % p.chars.length];
        if (c && c !== '.') {
          p.fn(this.env, e.time, c, p.gain, this.rootHz);
          this.scheduled++;
        }
      }
    }
    for (const m of this.mel) {
      const evs = m.byStep.get(e.step);
      if (!evs) continue;
      for (const ev of evs) {
        const dur = ev.len * e.stepDur;
        for (const d of ev.degrees) {
          const f = noteHz(this.scale, this.def.rootMidi + m.oct, d);
          m.fn(this.env, e.time, f, dur, ev.vel * m.gain);
          this.scheduled++;
        }
      }
    }
  }
}
