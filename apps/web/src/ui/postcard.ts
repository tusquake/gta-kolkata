import { BENGALI_FONT } from './fonts';
import type { Caption } from '../game/postcardCaption';

export const POSTCARD_W = 1200;
export const POSTCARD_H = 800;
export const GAME_NAME = 'GTA Kolkata';

const CREAM = '#f4efe0';
const RED = '#8e1b1b';
const INK = '#3a2a1c';

/** Draws an original stamp: a rising sun over river ripples, with a scalloped (perforated) edge. */
function drawStamp(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  g.save();
  g.fillStyle = CREAM;
  g.beginPath();
  g.rect(x, y, w, h);
  g.fill();
  // Perforations: cream circles cut into a dark backing.
  g.fillStyle = '#d9cfb4';
  g.fillRect(x - 4, y - 4, w + 8, h + 8);
  g.fillStyle = CREAM;
  g.fillRect(x, y, w, h);
  g.fillStyle = '#d9cfb4';
  const r = 5;
  for (let i = 0; i <= w; i += 14) {
    for (const yy of [y, y + h]) {
      g.beginPath();
      g.arc(x + i, yy, r, 0, Math.PI * 2);
      g.fill();
    }
  }
  for (let j = 0; j <= h; j += 14) {
    for (const xx of [x, x + w]) {
      g.beginPath();
      g.arc(xx, y + j, r, 0, Math.PI * 2);
      g.fill();
    }
  }
  // Face of the stamp.
  const ix = x + 12;
  const iy = y + 12;
  const iw = w - 24;
  const ih = h - 24;
  g.fillStyle = '#f2c14e';
  g.fillRect(ix, iy, iw, ih * 0.62);
  g.fillStyle = '#e4572e';
  g.beginPath();
  g.arc(ix + iw / 2, iy + ih * 0.62, iw * 0.3, Math.PI, 0);
  g.fill();
  g.fillStyle = '#1f6f78';
  g.fillRect(ix, iy + ih * 0.62, iw, ih * 0.38);
  g.strokeStyle = '#f4efe0';
  g.lineWidth = 2;
  for (let k = 0; k < 3; k++) {
    const yy = iy + ih * (0.7 + k * 0.1);
    g.beginPath();
    for (let i = 0; i <= iw; i += 8) {
      const yv = yy + Math.sin((i + k * 9) / 7) * 3;
      if (i === 0) g.moveTo(ix + i, yv);
      else g.lineTo(ix + i, yv);
    }
    g.stroke();
  }
  g.fillStyle = INK;
  g.textAlign = 'center';
  g.font = `700 20px ${BENGALI_FONT}`;
  g.fillText('কলকাতা', x + w / 2, iy + 26);
  g.font = `700 16px ${BENGALI_FONT}`;
  g.fillText('₹৫', x + w - 28, y + h - 18);
  g.restore();
}

/** A round postmark with wavy cancel lines. */
function drawPostmark(g: CanvasRenderingContext2D, cx: number, cy: number): void {
  g.save();
  g.strokeStyle = 'rgba(58,42,28,0.55)';
  g.fillStyle = 'rgba(58,42,28,0.6)';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(cx, cy, 52, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(cx, cy, 40, 0, Math.PI * 2);
  g.stroke();
  g.textAlign = 'center';
  g.font = `700 15px ${BENGALI_FONT}`;
  g.fillText('KOLKATA', cx, cy - 4);
  g.fillText('কলকাতা', cx, cy + 16);
  for (let k = 0; k < 4; k++) {
    g.beginPath();
    for (let i = 0; i <= 110; i += 6) {
      const px = cx - 150 + i;
      const py = cy - 22 + k * 14 + Math.sin(i / 8) * 4;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.stroke();
  }
  g.restore();
}

/** Cover-fits the source into a rectangle (centre-crop). */
function drawCover(
  g: CanvasRenderingContext2D,
  src: CanvasImageSource & { width: number; height: number },
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const s = Math.max(w / src.width, h / src.height);
  const sw = w / s;
  const sh = h / s;
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, x, y, w, h);
  g.restore();
}

/** Renders a 1200x800 postcard around a photo. Never throws on a missing 2D context. */
export function renderPostcard(
  photo: CanvasImageSource & { width: number; height: number },
  caption: Caption,
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = POSTCARD_W;
  out.height = POSTCARD_H;
  const g = out.getContext('2d');
  if (!g) return out;
  g.fillStyle = CREAM;
  g.fillRect(0, 0, POSTCARD_W, POSTCARD_H);
  // Paper edge and inner red rule.
  g.strokeStyle = '#d9cfb4';
  g.lineWidth = 6;
  g.strokeRect(3, 3, POSTCARD_W - 6, POSTCARD_H - 6);
  g.strokeStyle = RED;
  g.lineWidth = 3;
  g.strokeRect(22, 22, POSTCARD_W - 44, POSTCARD_H - 44);
  // Photo with a white mat.
  const px = 50;
  const py = 50;
  const pw = POSTCARD_W - 100;
  const ph = 590;
  g.fillStyle = '#fffaf0';
  g.fillRect(px - 6, py - 6, pw + 12, ph + 12);
  drawCover(g, photo, px, py, pw, ph);
  g.strokeStyle = 'rgba(0,0,0,0.25)';
  g.lineWidth = 2;
  g.strokeRect(px, py, pw, ph);
  // Stamp and postmark over the top-right corner.
  drawStamp(g, POSTCARD_W - 50 - 150, 28, 150, 180);
  drawPostmark(g, POSTCARD_W - 270, 120);
  // Caption.
  g.textAlign = 'left';
  g.fillStyle = RED;
  g.font = `700 44px ${BENGALI_FONT}`;
  g.fillText(caption.bengali, 60, 698);
  g.fillStyle = INK;
  g.font = `400 28px ${BENGALI_FONT}`;
  g.fillText(caption.english, 60, 742);
  g.textAlign = 'right';
  g.fillStyle = RED;
  g.font = `700 30px ${BENGALI_FONT}`;
  g.fillText(GAME_NAME, POSTCARD_W - 60, 700);
  g.fillStyle = INK;
  g.font = `400 20px ${BENGALI_FONT}`;
  g.fillText('কলকাতা থেকে শুভেচ্ছা · Greetings from Kolkata', POSTCARD_W - 60, 742);
  return out;
}

/** Downloads a canvas as a PNG through an <a download> link (no network). */
export function downloadCanvas(canvas: HTMLCanvasElement, name: string): boolean {
  try {
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = name;
    a.click();
    return true;
  } catch {
    return false;
  }
}

/** The small "Save postcard" button shown after a photo is taken. */
export class PostcardOffer {
  private readonly btn = document.createElement('button');
  private timer = 0;
  onClick: (() => void) | null = null;

  constructor() {
    this.btn.hidden = true;
    this.btn.style.cssText = `position:fixed;left:50%;bottom:104px;transform:translateX(-50%);z-index:32;
      padding:8px 16px;border:2px solid ${RED};border-radius:8px;background:${CREAM};color:${RED};
      font:700 15px ${BENGALI_FONT};cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.5)`;
    this.btn.textContent = '📮 পোস্টকার্ড সেভ করো · Save postcard (E)';
    this.btn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onClick?.();
    });
    document.body.append(this.btn);
  }

  get visible(): boolean {
    return !this.btn.hidden;
  }

  show(ms = 10_000): void {
    this.btn.hidden = false;
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.hide(), ms);
  }

  hide(): void {
    window.clearTimeout(this.timer);
    this.btn.hidden = true;
  }
}
