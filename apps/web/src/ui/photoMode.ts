import { BENGALI_FONT } from './fonts';
import {
  FILTER_DEFS,
  FRAME_DEFS,
  applyFilterToPixels,
  cssFilter,
  drawFrame,
  frameOverlayCss,
  nextIndex,
  tintOverlay,
  type FilterParams,
  type FrameId,
} from '../game/photoStyles';

export interface PhotoFilter {
  id: string;
  bengali: string;
  english: string;
  /** CSS filter applied to the canvas while composing and to the saved picture. */
  css: string;
  params: FilterParams;
}

export const PHOTO_FILTERS: PhotoFilter[] = FILTER_DEFS.map((f) => ({
  id: f.id,
  bengali: f.bengali,
  english: f.english,
  css: cssFilter(f.params),
  params: f.params,
}));

const FRAME_KEY = 'gta-kolkata:photoFrame';
const FILTER_KEY = 'gta-kolkata:photoFilter';

function store(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** True when the 2D canvas context supports `ctx.filter` (Safari does not). */
function canvasFilterSupported(g: CanvasRenderingContext2D): boolean {
  return typeof g.filter === 'string';
}

/**
 * Photo mode: hides the HUD, adds a Bengali-styled frame, cycles filters with ←/→ and saves a PNG
 * (Enter or Space). The game decides which landmark is in the shot.
 */
export class PhotoMode {
  private readonly frame = document.createElement('div');
  private readonly label = document.createElement('div');
  private readonly tint = document.createElement('div');
  private readonly title = document.createElement('div');
  private index = 0;
  private frameIndex = 0;
  private active = false;
  /** The last captured frame with the filter but without the border (for postcards). */
  lastFrame: HTMLCanvasElement | null = null;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.frame.id = 'photo-frame';
    this.frame.hidden = true;
    this.frame.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:30;font-family:${BENGALI_FONT};
      box-shadow:inset 0 0 0 14px #f4efe0, inset 0 0 0 18px #8e1b1b, inset 0 0 0 22px #f4efe0;`;
    this.tint.style.cssText =
      'position:fixed;inset:0;pointer-events:none;z-index:29;mix-blend-mode:multiply;display:none';
    document.body.append(this.tint);
    try {
      const f = store()?.getItem(FILTER_KEY);
      const i = PHOTO_FILTERS.findIndex((x) => x.id === f);
      if (i >= 0) this.index = i;
      const fr = store()?.getItem(FRAME_KEY);
      const j = FRAME_DEFS.findIndex((x) => x.id === fr);
      if (j >= 0) this.frameIndex = j;
    } catch {
      /* storage blocked */
    }
    const title = this.title;
    title.textContent = 'কলকাতার স্মৃতি · Memories of Kolkata';
    title.style.cssText =
      'position:absolute;left:0;right:0;bottom:30px;text-align:center;color:#8e1b1b;font-weight:700;font-size:20px;text-shadow:0 1px 0 #f4efe0';
    this.label.style.cssText =
      'position:absolute;left:0;right:0;top:34px;text-align:center;color:#fff;font-size:14px;text-shadow:0 1px 4px #000';
    const hint = document.createElement('div');
    hint.textContent =
      '← → filter · ↑ ↓ frame · Enter/Space take photo · + − zoom · C exit  /  ফিল্টার · ফ্রেম · ছবি তোলা';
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
    if (!on) {
      this.canvas.style.filter = 'none';
      this.tint.style.display = 'none';
    } else this.apply();
  }

  /** Moves to the next/previous filter (dir = +1 / -1). */
  cycle(dir: number): void {
    this.index = (this.index + dir + PHOTO_FILTERS.length) % PHOTO_FILTERS.length;
    this.apply();
  }

  get frameId(): FrameId {
    return FRAME_DEFS[this.frameIndex]!.id;
  }

  /** Moves to the next/previous frame style (dir = +1 / -1). */
  cycleFrame(dir: number): void {
    this.frameIndex = nextIndex(this.frameIndex, dir, FRAME_DEFS.length);
    this.apply();
  }

  private apply(): void {
    const f = this.filter;
    this.canvas.style.filter = f.css;
    const tint = tintOverlay(f.params);
    this.tint.style.display = tint ? 'block' : 'none';
    if (tint) this.tint.style.background = tint;
    const fr = FRAME_DEFS[this.frameIndex]!;
    this.frame.style.cssText = this.frame.style.cssText.replace(/box-shadow:[^;]*;?/g, '');
    this.frame.style.cssText += frameOverlayCss(fr.id);
    this.title.style.display = fr.id === 'postcard' ? '' : 'none';
    this.label.textContent = `${f.bengali} · ${f.english}   |   ${fr.bengali} · ${fr.english}`;
    try {
      store()?.setItem(FILTER_KEY, f.id);
      store()?.setItem(FRAME_KEY, fr.id);
    } catch {
      /* storage blocked */
    }
  }

  /** Applies the colour filter to a copy of the canvas (CSS filter when supported, else pixels). */
  private filtered(): HTMLCanvasElement {
    const out = document.createElement('canvas');
    out.width = this.canvas.width;
    out.height = this.canvas.height;
    const g = out.getContext('2d')!;
    const params: FilterParams = this.filter.params;
    if (canvasFilterSupported(g)) {
      g.filter = this.filter.css;
      g.drawImage(this.canvas, 0, 0);
      g.filter = 'none';
      const tint = params.tint;
      if (tint.some((t) => t !== 1)) {
        const img = g.getImageData(0, 0, out.width, out.height);
        applyFilterToPixels(img.data, params, false); // tint only; CSS filter did the rest
        g.putImageData(img, 0, 0);
      }
    } else {
      g.drawImage(this.canvas, 0, 0);
      const img = g.getImageData(0, 0, out.width, out.height);
      applyFilterToPixels(img.data, params, true);
      g.putImageData(img, 0, 0);
    }
    return out;
  }

  /**
   * Saves the current frame (call right after rendering, in the same frame) with the filter and
   * a painted border. Returns the data URL, or null if the browser blocks it.
   */
  capture(download = true): string | null {
    try {
      const out = this.filtered();
      const g = out.getContext('2d')!;
      this.lastFrame = document.createElement('canvas');
      this.lastFrame.width = out.width;
      this.lastFrame.height = out.height;
      this.lastFrame.getContext('2d')?.drawImage(out, 0, 0);
      drawFrame(g, this.frameId, out.width, out.height, BENGALI_FONT);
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
