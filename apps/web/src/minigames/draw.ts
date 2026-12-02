import { BENGALI_FONT } from '../ui/fonts';
import type { Bilingual } from './types';

export const COLORS = {
  panel: '#151a26',
  ink: '#f4f1e8',
  accent: '#f7c600',
  good: '#5fd068',
  bad: '#ff6b5e',
  sky: '#8fd3f4',
  dim: 'rgba(255,255,255,0.65)',
};

export function font(size: number, bold = false): string {
  return `${bold ? '700' : '400'} ${size}px ${BENGALI_FONT}`;
}

export function text(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  size = 16,
  color: string = COLORS.ink,
  align: CanvasTextAlign = 'left',
  bold = false,
): void {
  ctx.font = font(size, bold);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

/** Bengali line over an English line, centred on (x, y). */
export function bi(
  ctx: CanvasRenderingContext2D,
  b: Bilingual,
  x: number,
  y: number,
  size = 16,
  color: string = COLORS.ink,
  align: CanvasTextAlign = 'center',
  bold = false,
): void {
  text(ctx, b.bn, x, y - size * 0.6, size, color, align, bold);
  text(ctx, b.en, x, y + size * 0.7, Math.round(size * 0.8), color, align, false);
}

export function rrect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill?: string,
  stroke?: string,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

export function circle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fill?: string,
  stroke?: string,
  lw = 2,
): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

export function bar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  frac: number,
  color: string,
): void {
  rrect(ctx, x, y, w, h, h / 2, 'rgba(255,255,255,0.15)');
  if (frac > 0) rrect(ctx, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2, color);
}
