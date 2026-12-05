/** Synthesised storm sounds: rolling thunder (W02) and the hum of power coming back (W06). */
import type { SynthEnv } from './instruments';

/** Pure shape of a thunder clap: how long it rolls and how dark it sounds, by distance. */
export function thunderShape(distance: number): { duration: number; cutoff: number } {
  const d = Math.min(1, Math.max(0, distance / 4000));
  return { duration: 1.6 + 3.2 * d, cutoff: 1100 - 700 * d };
}

/** One thunder clap: a crack (near strikes only) then a long low rumble with stuttering swells. */
export function playThunder(env: SynthEnv, t: number, gain: number, distance: number): void {
  const { ctx, out, noise } = env;
  const g0 = Math.min(0.9, Math.max(0, gain)) * 0.55;
  if (g0 <= 0.001) return;
  const { duration, cutoff } = thunderShape(distance);

  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(cutoff, t);
  lp.frequency.exponentialRampToValueAtTime(110, t + duration);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(g0, t + 0.12);
  // Rolling swells as the sound bounces between buildings.
  g.gain.exponentialRampToValueAtTime(g0 * 0.45, t + duration * 0.25);
  g.gain.exponentialRampToValueAtTime(g0 * 0.8, t + duration * 0.38);
  g.gain.exponentialRampToValueAtTime(g0 * 0.25, t + duration * 0.65);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  src.connect(lp).connect(g).connect(out);
  src.start(t);
  src.stop(t + duration + 0.1);

  if (distance < 1200) {
    // A sharp crack for close strikes.
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 600;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(g0 * 0.9, t);
    cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    const s2 = ctx.createBufferSource();
    s2.buffer = noise;
    s2.connect(hp).connect(cg).connect(out);
    s2.start(t);
    s2.stop(t + 0.2);
  }
}

/** The low mains hum and a soft relay clunk when the lights come back on. */
export function playLightReturn(env: SynthEnv, t: number, gain: number): void {
  const { ctx, out } = env;
  const g0 = Math.min(1, Math.max(0, gain)) * 0.07;
  if (g0 <= 0.0005) return;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(g0, t + 0.08);
  g.gain.setValueAtTime(g0, t + 0.5);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
  g.connect(out);
  for (const [f, a] of [
    [100, 1],
    [200, 0.4],
    [300, 0.15],
  ] as const) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f * 0.9, t);
    o.frequency.linearRampToValueAtTime(f, t + 0.3);
    const og = ctx.createGain();
    og.gain.value = a;
    o.connect(og).connect(g);
    o.start(t);
    o.stop(t + 1.7);
  }
}
