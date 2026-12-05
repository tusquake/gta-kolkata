/**
 * A tiny synthesised dhak rhythm for the Bisarjan procession: a soft thump with a bright tick on
 * the accent beats, louder the closer the player is. Own AudioContext, created lazily after the
 * first user gesture; silent where Web Audio is missing (tests).
 */
const PATTERN = [1, 0.35, 0.7, 0.35, 1, 0.35, 0.7, 0.55];
const STEP = 0.2;

export function dhakGain(distance: number, maxDistance = 90): number {
  if (!Number.isFinite(distance) || distance >= maxDistance) return 0;
  const k = 1 - Math.max(0, distance) / maxDistance;
  return k * k;
}

export class Dhak {
  private ctx: AudioContext | null = null;
  private step = 0;
  private timer = 0;

  private context(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor =
      typeof window === 'undefined'
        ? undefined
        : (window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
    if (!Ctor) return null;
    try {
      this.ctx = new Ctor();
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  /** Call every frame while the procession marches; `gain` 0..1 from dhakGain. */
  update(dt: number, gain: number): void {
    if (gain <= 0.01) {
      this.timer = 0;
      return;
    }
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = STEP;
    const ctx = this.context();
    if (!ctx || ctx.state === 'closed') return;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    if (ctx.state !== 'running') return;
    const accent = PATTERN[this.step % PATTERN.length]!;
    const tick = this.step % 4 === 0;
    this.step++;
    this.hit(ctx, accent * gain * 0.35, tick);
  }

  private hit(ctx: AudioContext, vol: number, tick: boolean): void {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(70, t + 0.12);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.22);
    if (tick) {
      const o2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      o2.type = 'triangle';
      o2.frequency.setValueAtTime(2400, t);
      g2.gain.setValueAtTime(vol * 0.25, t);
      g2.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      o2.connect(g2).connect(ctx.destination);
      o2.start(t);
      o2.stop(t + 0.06);
    }
  }

  dispose(): void {
    void this.ctx?.close().catch(() => undefined);
    this.ctx = null;
  }
}
