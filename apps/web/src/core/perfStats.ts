/** Frame-time statistics for the F3 diagnostics overlay (pure; no DOM). */

/** Fixed-size ring buffer of numbers. */
export class RingBuffer {
  private readonly buf: number[];
  private head = 0;
  private len = 0;

  constructor(readonly capacity: number) {
    this.buf = new Array<number>(Math.max(1, Math.floor(capacity))).fill(0);
  }

  push(v: number): void {
    if (!Number.isFinite(v)) return;
    this.buf[this.head] = v;
    this.head = (this.head + 1) % this.buf.length;
    this.len = Math.min(this.len + 1, this.buf.length);
  }

  get size(): number {
    return this.len;
  }

  /** Oldest first. */
  values(): number[] {
    const out: number[] = [];
    const start = (this.head - this.len + this.buf.length) % this.buf.length;
    for (let i = 0; i < this.len; i++) out.push(this.buf[(start + i) % this.buf.length]!);
    return out;
  }

  clear(): void {
    this.head = 0;
    this.len = 0;
  }
}

export interface FrameStats {
  samples: number;
  avgMs: number;
  p95Ms: number;
  maxMs: number;
  fps: number;
  /** 1% low FPS (from the p99 frame time). */
  low1Fps: number;
}

/** Nearest-rank percentile of an unsorted list (p in 0..100). */
export function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil((Math.min(100, Math.max(0, p)) / 100) * sorted.length);
  return sorted[Math.max(0, rank - 1)]!;
}

export class FrameStatsTracker {
  private readonly ring: RingBuffer;

  constructor(capacity = 240) {
    this.ring = new RingBuffer(capacity);
  }

  /** Adds one frame time in milliseconds. */
  add(ms: number): void {
    if (ms >= 0) this.ring.push(ms);
  }

  stats(): FrameStats {
    const v = this.ring.values();
    if (v.length === 0) return { samples: 0, avgMs: 0, p95Ms: 0, maxMs: 0, fps: 0, low1Fps: 0 };
    const avg = v.reduce((a, b) => a + b, 0) / v.length;
    const p99 = percentile(v, 99);
    return {
      samples: v.length,
      avgMs: avg,
      p95Ms: percentile(v, 95),
      maxMs: Math.max(...v),
      fps: avg > 0 ? 1000 / avg : 0,
      low1Fps: p99 > 0 ? 1000 / p99 : 0,
    };
  }

  values(): number[] {
    return this.ring.values();
  }
}

export interface DiagSnapshot {
  frame: FrameStats;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  chunks: number;
  pedestrians: number;
  vehicles: number;
  /** Used JS heap in MB, or null when the browser does not expose it. */
  heapMB: number | null;
  quality: string;
}

/** Plain-text report for the "copy report" button. */
export function formatReport(d: DiagSnapshot, now = new Date()): string {
  const f = d.frame;
  return [
    `GTA Kolkata diagnostics ${now.toISOString()}`,
    `FPS ${f.fps.toFixed(1)}  frame avg ${f.avgMs.toFixed(1)} ms  p95 ${f.p95Ms.toFixed(1)} ms  max ${f.maxMs.toFixed(1)} ms  1% low ${f.low1Fps.toFixed(1)} fps  (${f.samples} frames)`,
    `Draw calls ${d.drawCalls}  triangles ${d.triangles}  geometries ${d.geometries}  textures ${d.textures}`,
    `Chunks ${d.chunks}  pedestrians ${d.pedestrians}  vehicles ${d.vehicles}`,
    `JS heap ${d.heapMB === null ? 'n/a' : d.heapMB.toFixed(0) + ' MB'}  quality ${d.quality}`,
  ].join('\n');
}

/** Frame-time colour class for the sparkline: good <= 17ms, ok <= 34ms, else bad. */
export function frameClass(ms: number): 'good' | 'ok' | 'bad' {
  return ms <= 17.5 ? 'good' : ms <= 34 ? 'ok' : 'bad';
}
