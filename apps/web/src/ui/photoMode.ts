import { BENGALI_FONT } from './fonts';

export interface PhotoFilter {
  id: string;
  bengali: string;
  english: string;
  /** CSS filter applied to the canvas while composing and to the saved picture. */
  css: string;
}

export const PHOTO_FILTERS: PhotoFilter[] = [
  { id: 'none', bengali: 'স্বাভাবিক', english: 'Natural', css: 'none' },
  {
    id: 'sepia',
    bengali: 'পুরনো দিনের',
    english: 'Old Kolkata',
    css: 'sepia(0.75) contrast(1.05)',
  },
  { id: 'bw', bengali: 'সাদা-কালো', english: 'Black & white', css: 'grayscale(1) contrast(1.15)' },
  {
    id: 'golden',
    bengali: 'সোনালি',
    english: 'Golden hour',
    css: 'saturate(1.25) sepia(0.25) hue-rotate(-10deg) brightness(1.05)',
  },
  {
    id: 'cool',
    bengali: 'ঠান্ডা',
    english: 'Cool morning',
    css: 'saturate(0.9) hue-rotate(15deg) brightness(1.02)',
  },
  { id: 'vivid', bengali: 'রঙিন', english: 'Vivid', css: 'saturate(1.6) contrast(1.1)' },
];

/**
 * Photo mode: hides the HUD, adds a Bengali-styled frame, cycles filters with ←/→ and saves a PNG
 * (Enter or Space). The game decides which landmark is in the shot.
 */
export class PhotoMode {
  private readonly frame = document.createElement('div');
  private readonly label = document.createElement('div');
  private index = 0;
  private active = false;
  /** The last captured frame with the filter but without the border (for postcards). */
  lastFrame: HTMLCanvasElement | null = null;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.frame.id = 'photo-frame';
    this.frame.hidden = true;
    this.frame.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:30;font-family:${BENGALI_FONT};
      box-shadow:inset 0 0 0 14px #f4efe0, inset 0 0 0 18px #8e1b1b, inset 0 0 0 22px #f4efe0;`;
    const title = document.createElement('div');
    title.textContent = 'কলকাতার স্মৃতি · Memories of Kolkata';
    title.style.cssText =
      'position:absolute;left:0;right:0;bottom:30px;text-align:center;color:#8e1b1b;font-weight:700;font-size:20px;text-shadow:0 1px 0 #f4efe0';
    this.label.style.cssText =
      'position:absolute;left:0;right:0;top:34px;text-align:center;color:#fff;font-size:14px;text-shadow:0 1px 4px #000';
    const hint = document.createElement('div');
    hint.textContent = '← → filter · Enter/Space take photo · + − zoom · C exit';
    hint.style.cssText =
      'position:absolute;left:0;right:0;bottom:62px;text-align:center;color:#fff;font-size:12px;opacity:.85;text-shadow:0 1px 4px #000';
    this.frame.append(title, this.label, hint);
    document.body.append(this.frame);
  }

  get isActive(): boolean {
    return this.active;
  }

  get filter(): PhotoFilter {
    return PHOTO_FILTERS[this.index]!;
  }

  setActive(on: boolean): void {
    this.active = on;
    this.frame.hidden = !on;
    document.body.classList.toggle('photo-mode', on);
    if (!on) this.canvas.style.filter = 'none';
    else this.apply();
  }

  /** Moves to the next/previous filter (dir = +1 / -1). */
  cycle(dir: number): void {
    this.index = (this.index + dir + PHOTO_FILTERS.length) % PHOTO_FILTERS.length;
    this.apply();
  }

  private apply(): void {
    const f = this.filter;
    this.canvas.style.filter = f.css;
    this.label.textContent = `${f.bengali} · ${f.english}`;
  }

  /**
   * Saves the current frame (call right after rendering, in the same frame) with the filter and
   * a painted border. Returns the data URL, or null if the browser blocks it.
   */
  capture(download = true): string | null {
    try {
      const out = document.createElement('canvas');
      out.width = this.canvas.width;
      out.height = this.canvas.height;
      const g = out.getContext('2d')!;
      g.filter = this.filter.css;
      g.drawImage(this.canvas, 0, 0);
      g.filter = 'none';
      this.lastFrame = document.createElement('canvas');
      this.lastFrame.width = out.width;
      this.lastFrame.height = out.height;
      this.lastFrame.getContext('2d')?.drawImage(out, 0, 0);
      const w = out.width;
      const h = out.height;
      const b = Math.round(Math.min(w, h) * 0.02);
      g.strokeStyle = '#f4efe0';
      g.lineWidth = b * 2;
      g.strokeRect(b, b, w - 2 * b, h - 2 * b);
      g.strokeStyle = '#8e1b1b';
      g.lineWidth = b * 0.5;
      g.strokeRect(b * 2.2, b * 2.2, w - 4.4 * b, h - 4.4 * b);
      g.fillStyle = '#f4efe0';
      g.fillRect(0, h - b * 7, w, b * 7);
      g.fillStyle = '#8e1b1b';
      g.textAlign = 'center';
      g.font = `700 ${b * 3.2}px ${BENGALI_FONT}`;
      g.fillText('কলকাতার স্মৃতি · Memories of Kolkata', w / 2, h - b * 2.4);
      const url = out.toDataURL('image/png');
      if (download) {
        const a = document.createElement('a');
        a.href = url;
        a.download = `kolkata-${Date.now()}.png`;
        a.click();
      }
      return url;
    } catch {
      return null;
    }
  }
}
