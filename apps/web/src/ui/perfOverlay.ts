import './platform.css';
import { FrameStatsTracker, formatReport, frameClass, type DiagSnapshot } from '../core/perfStats';

export interface PerfSources {
  /** WebGLRenderer.info numbers. */
  renderInfo(): { drawCalls: number; triangles: number; geometries: number; textures: number };
  counts(): { chunks: number; pedestrians: number; vehicles: number };
  quality(): string;
}

/** F3 diagnostics: FPS, frame time avg / p95, renderer counts, heap, sparkline, copy report. */
export class PerfOverlay {
  private readonly root = document.createElement('div');
  private readonly text = document.createElement('div');
  private readonly graph = document.createElement('canvas');
  private readonly copyBtn = document.createElement('button');
  private readonly tracker = new FrameStatsTracker(240);
  private open_ = false;
  private sinceDraw = 0;
  private last: DiagSnapshot | null = null;

  constructor(private readonly src: PerfSources) {
    this.root.id = 'perf-overlay';
    this.root.hidden = true;
    this.graph.width = 240;
    this.graph.height = 36;
    this.copyBtn.textContent = 'রিপোর্ট কপি · Copy report';
    this.copyBtn.addEventListener('click', () => void this.copy());
    this.root.append(this.text, this.graph, this.copyBtn);
    document.body.appendChild(this.root);
  }

  get isOpen(): boolean {
    return this.open_;
  }

  toggle(): void {
    this.open_ = !this.open_;
    this.root.hidden = !this.open_;
  }

  /** Call every frame with the real frame time in seconds (works while hidden: stats keep rolling). */
  frame(rawDt: number): void {
    this.tracker.add(rawDt * 1000);
    if (!this.open_) return;
    this.sinceDraw += rawDt;
    if (this.sinceDraw < 0.25) return;
    this.sinceDraw = 0;
    this.draw();
  }

  snapshot(): DiagSnapshot {
    const r = this.src.renderInfo();
    const c = this.src.counts();
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    return {
      frame: this.tracker.stats(),
      drawCalls: r.drawCalls,
      triangles: r.triangles,
      geometries: r.geometries,
      textures: r.textures,
      chunks: c.chunks,
      pedestrians: c.pedestrians,
      vehicles: c.vehicles,
      heapMB: mem ? mem.usedJSHeapSize / 1048576 : null,
      quality: this.src.quality(),
    };
  }

  private draw(): void {
    const d = (this.last = this.snapshot());
    const f = d.frame;
    this.text.textContent = [
      `FPS ${f.fps.toFixed(0)}   frame ${f.avgMs.toFixed(1)} ms avg · ${f.p95Ms.toFixed(1)} ms p95`,
      `draw calls ${d.drawCalls}   triangles ${d.triangles.toLocaleString()}`,
      `geometries ${d.geometries}   textures ${d.textures}`,
      `chunks ${d.chunks}   peds ${d.pedestrians}   vehicles ${d.vehicles}`,
      `JS heap ${d.heapMB === null ? 'n/a' : d.heapMB.toFixed(0) + ' MB'}   quality ${d.quality}`,
    ].join('\n');
    const g = this.graph.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, 240, 36);
    const vals = this.tracker.values();
    const colours = { good: '#6fd36f', ok: '#f0c040', bad: '#f06060' };
    vals.forEach((ms, i) => {
      const h = Math.min(36, (ms / 50) * 36);
      g.fillStyle = colours[frameClass(ms)];
      g.fillRect(i, 36 - h, 1, h);
    });
  }

  async copy(): Promise<void> {
    const txt = formatReport(this.last ?? this.snapshot());
    try {
      await navigator.clipboard.writeText(txt);
      this.copyBtn.textContent = 'কপি হয়েছে · Copied!';
    } catch {
      // Clipboard blocked (insecure origin): fall back to a hidden textarea.
      const ta = document.createElement('textarea');
      ta.value = txt;
      document.body.append(ta);
      ta.select();
      try {
        document.execCommand('copy');
        this.copyBtn.textContent = 'কপি হয়েছে · Copied!';
      } catch {
        this.copyBtn.textContent = 'কপি করা গেল না · Copy failed';
      }
      ta.remove();
    }
    window.setTimeout(() => (this.copyBtn.textContent = 'রিপোর্ট কপি · Copy report'), 1800);
  }
}
