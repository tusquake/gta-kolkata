/** Fixed-render, variable-dt game loop. dt is clamped so tab switches don't cause huge jumps. */
export type FrameCallback = (dt: number, elapsed: number) => void;

export class GameLoop {
  private last = 0;
  private elapsed = 0;
  private handle = 0;
  private running = false;

  constructor(private readonly onFrame: FrameCallback) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      const dt = Math.min((now - this.last) / 1000, 0.1);
      this.last = now;
      this.elapsed += dt;
      this.onFrame(dt, this.elapsed);
      this.handle = requestAnimationFrame(tick);
    };
    this.handle = requestAnimationFrame(tick);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.handle);
  }
}
