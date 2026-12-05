/** Small synthesised sounds for the feel layer: tyre squeal (one persistent voice) and impact thump. */
import type { SquealParams } from './skid';

/** One looping squeal voice: band-passed noise plus a thin tone, its gain eased by slip. */
export class SquealVoice {
  private readonly gain: GainNode;
  private readonly band: BiquadFilterNode;
  private readonly osc: OscillatorNode;
  private level = 0;

  constructor(
    private readonly ctx: BaseAudioContext,
    out: AudioNode,
    noise: AudioBuffer,
  ) {
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(out);
    this.band = ctx.createBiquadFilter();
    this.band.type = 'bandpass';
    this.band.frequency.value = 800;
    this.band.Q.value = 6;
    this.band.connect(this.gain);
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    src.connect(this.band);
    src.start();
    this.osc = ctx.createOscillator();
    this.osc.type = 'sawtooth';
    this.osc.frequency.value = 800;
    // A little vibrato makes the rubber "sing".
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 17;
    const depth = ctx.createGain();
    depth.gain.value = 25;
    lfo.connect(depth).connect(this.osc.frequency);
    this.osc.connect(this.band);
    this.osc.start();
    lfo.start();
  }

  /** Current target gain (for tests / idle detection). */
  get current(): number {
    return this.level;
  }

  set(p: SquealParams): void {
    const t = this.ctx.currentTime;
    this.level = p.gain;
    this.gain.gain.setTargetAtTime(p.gain, t, p.gain > 0 ? 0.04 : 0.09);
    if (p.gain > 0) {
      this.band.frequency.setTargetAtTime(p.freq, t, 0.06);
      this.band.Q.setTargetAtTime(p.q, t, 0.06);
      this.osc.frequency.setTargetAtTime(p.freq * 1.02, t, 0.06);
    }
  }
}

/** A dull crunch-thump for a collision; `strength` 0..1. */
export function playImpact(
  ctx: BaseAudioContext,
  out: AudioNode,
  noise: AudioBuffer,
  strength: number,
  gainScale: number,
  t = ctx.currentTime,
): void {
  const peak = Math.min(0.5, 0.12 + strength * 0.4) * gainScale;
  if (peak <= 0.005) return;
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(120, t);
  o.frequency.exponentialRampToValueAtTime(38, t + 0.22);
  const g = ctx.createGain();
  g.gain.setValueAtTime(peak, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + 0.32);
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(2200, t);
  lp.frequency.exponentialRampToValueAtTime(260, t + 0.2);
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(peak * 0.9, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  src.connect(lp).connect(ng).connect(out);
  src.start(t, Math.random() * 0.5, 0.25);
}
