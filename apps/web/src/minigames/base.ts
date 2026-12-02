import { FIXED_DT } from './common';
import { COLORS } from './draw';
import type { Bilingual, MiniGame, MiniGameResult } from './types';

export interface ButtonSpec {
  label: Bilingual;
  /** Virtual key code sent to `key()`; real KeyboardEvent codes work too. */
  code: string;
  /** Hold buttons send down on press and up on release; others send a down+up tap. */
  hold?: boolean;
}

export const LOGICAL_W = 640;
export const LOGICAL_H = 400;

/**
 * Canvas-based view shell. Subclasses implement `step` (fixed 1/60 s), `render` and input.
 * On-screen buttons (touch) are declared via `buttons()` and arrive as `key()` calls.
 */
export abstract class CanvasGame implements MiniGame {
  abstract readonly id: string;
  abstract readonly title: Bilingual;
  abstract readonly instructions: Bilingual;
  abstract readonly done: boolean;
  abstract result(): MiniGameResult | null;
  abstract key(code: string, down: boolean): void;
  protected abstract step(dt: number): void;
  protected abstract render(ctx: CanvasRenderingContext2D): void;

  protected buttons(): ButtonSpec[] {
    return [];
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  pointer(_x: number, _y: number, _type: 'down' | 'move' | 'up'): void {
    /* optional */
  }

  private acc = 0;
  private wrap: HTMLElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;

  start(root: HTMLElement): void {
    const wrap = document.createElement('div');
    wrap.className = 'mg-stage';
    const canvas = document.createElement('canvas');
    canvas.width = LOGICAL_W;
    canvas.height = LOGICAL_H;
    canvas.className = 'mg-canvas';
    wrap.appendChild(canvas);
    const specs = this.buttons();
    if (specs.length) {
      const row = document.createElement('div');
      row.className = 'mg-buttons';
      for (const s of specs) row.appendChild(this.makeButton(s));
      wrap.appendChild(row);
    }
    root.appendChild(wrap);
    this.wrap = wrap;
    this.ctx = canvas.getContext('2d');
    const pos = (e: PointerEvent): [number, number] => {
      const r = canvas.getBoundingClientRect();
      return [
        ((e.clientX - r.left) / Math.max(1, r.width)) * LOGICAL_W,
        ((e.clientY - r.top) / Math.max(1, r.height)) * LOGICAL_H,
      ];
    };
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture?.(e.pointerId);
      const [x, y] = pos(e);
      this.pointer(x, y, 'down');
    });
    canvas.addEventListener('pointermove', (e) => {
      const [x, y] = pos(e);
      this.pointer(x, y, 'move');
    });
    const up = (e: PointerEvent): void => {
      const [x, y] = pos(e);
      this.pointer(x, y, 'up');
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    this.onStart();
    this.draw();
  }

  protected onStart(): void {
    /* optional */
  }

  private makeButton(s: ButtonSpec): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mg-btn';
    b.innerHTML = `<span class="bn">${s.label.bn}</span><span class="en">${s.label.en}</span>`;
    b.style.touchAction = 'manipulation';
    if (s.hold) {
      const release = (): void => this.key(s.code, false);
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        b.setPointerCapture?.(e.pointerId);
        this.key(s.code, true);
      });
      b.addEventListener('pointerup', release);
      b.addEventListener('pointercancel', release);
    } else {
      b.addEventListener('click', () => {
        this.key(s.code, true);
        this.key(s.code, false);
      });
    }
    return b;
  }

  update(dt: number): void {
    this.acc = Math.min(this.acc + dt, 0.25);
    while (this.acc >= FIXED_DT) {
      this.acc -= FIXED_DT;
      if (!this.done) this.step(FIXED_DT);
    }
    this.draw();
  }

  private draw(): void {
    if (!this.ctx) return;
    this.ctx.save();
    this.ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);
    this.ctx.fillStyle = COLORS.panel;
    this.ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    this.render(this.ctx);
    this.ctx.restore();
  }

  dispose(): void {
    this.wrap?.remove();
    this.wrap = null;
    this.ctx = null;
  }
}
