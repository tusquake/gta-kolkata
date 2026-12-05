/**
 * Photo mode looks: colour filters (one parameter table drives both the live CSS preview and the
 * saved picture, with a pixel fallback for browsers whose canvas has no `filter`) and frames.
 */

export interface FilterParams {
  /** Saturation multiplier (1 = unchanged). */
  sat: number;
  contrast: number;
  bright: number;
  /** 0..1 mix toward the sepia matrix. */
  sepia: number;
  /** 0..1 mix toward greyscale. */
  gray: number;
  /** Per-channel multiplier applied last (colour cast). */
  tint: readonly [number, number, number];
}

const NEUTRAL: FilterParams = {
  sat: 1,
  contrast: 1,
  bright: 1,
  sepia: 0,
  gray: 0,
  tint: [1, 1, 1],
};

export interface FilterDef {
  id: string;
  bengali: string;
  english: string;
  params: FilterParams;
}

const p = (o: Partial<FilterParams>): FilterParams => ({ ...NEUTRAL, ...o });

export const FILTER_DEFS: readonly FilterDef[] = [
  { id: 'none', bengali: 'স্বাভাবিক', english: 'Natural', params: NEUTRAL },
  {
    id: 'sepia',
    bengali: 'পুরনো দিনের',
    english: 'Sepia',
    params: p({ sepia: 0.8, contrast: 1.05 }),
  },
  {
    id: 'bw',
    bengali: 'সাদা-কালো',
    english: 'Noir',
    params: p({ gray: 1, contrast: 1.25, bright: 0.95 }),
  },
  {
    id: 'monsoon',
    bengali: 'বর্ষার নীল',
    english: 'Monsoon blue',
    params: p({ sat: 0.85, contrast: 1.05, bright: 0.97, tint: [0.88, 0.99, 1.14] }),
  },
  {
    id: 'golden',
    bengali: 'সোনালি',
    english: 'Golden hour',
    params: p({ sat: 1.2, sepia: 0.2, bright: 1.05, tint: [1.1, 1.0, 0.82] }),
  },
  {
    id: 'puja',
    bengali: 'রঙিন পুজো',
    english: 'Vivid Puja',
    params: p({ sat: 1.7, contrast: 1.12, bright: 1.03, tint: [1.06, 0.98, 1.0] }),
  },
];

export const isNeutral = (f: FilterParams): boolean =>
  f.sat === 1 &&
  f.contrast === 1 &&
  f.bright === 1 &&
  f.sepia === 0 &&
  f.gray === 0 &&
  f.tint.every((t) => t === 1);

/**
 * CSS `filter` string for the parameters ('none' when neutral). The tint has no CSS-filter
 * equivalent, so it is approximated with hue-rotate-free sepia/saturate; the exact tint is applied
 * by the pixel path and the live preview overlay (see `tintOverlay`).
 */
export function cssFilter(f: FilterParams): string {
  const parts: string[] = [];
  if (f.gray > 0) parts.push(`grayscale(${f.gray})`);
  if (f.sepia > 0) parts.push(`sepia(${f.sepia})`);
  if (f.sat !== 1) parts.push(`saturate(${f.sat})`);
  if (f.contrast !== 1) parts.push(`contrast(${f.contrast})`);
  if (f.bright !== 1) parts.push(`brightness(${f.bright})`);
  return parts.length ? parts.join(' ') : 'none';
}

/** rgba colour laid over the live view (multiply blend) to preview the tint; null when none. */
export function tintOverlay(f: FilterParams): string | null {
  const [r, g, b] = f.tint;
  if (r === 1 && g === 1 && b === 1) return null;
  const c = (v: number) => Math.round(Math.min(255, Math.max(0, v * 255)));
  return `rgb(${c(Math.min(1, r))}, ${c(Math.min(1, g))}, ${c(Math.min(1, b))})`;
}

const clamp255 = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : v);

/** Applies the filter to RGBA pixels in place (used when canvas `filter` is unsupported, and for the tint). */
export function applyFilterToPixels(
  data: Uint8ClampedArray | number[],
  f: FilterParams,
  includeCss = true,
): void {
  for (let i = 0; i + 3 < data.length; i += 4) {
    let r = data[i]!;
    let g = data[i + 1]!;
    let b = data[i + 2]!;
    if (includeCss) {
      if (f.gray > 0) {
        const l = 0.299 * r + 0.587 * g + 0.114 * b;
        r += (l - r) * f.gray;
        g += (l - g) * f.gray;
        b += (l - b) * f.gray;
      }
      if (f.sepia > 0) {
        const sr = 0.393 * r + 0.769 * g + 0.189 * b;
        const sg = 0.349 * r + 0.686 * g + 0.168 * b;
        const sb = 0.272 * r + 0.534 * g + 0.131 * b;
        r += (sr - r) * f.sepia;
        g += (sg - g) * f.sepia;
        b += (sb - b) * f.sepia;
      }
      if (f.sat !== 1) {
        const l = 0.299 * r + 0.587 * g + 0.114 * b;
        r = l + (r - l) * f.sat;
        g = l + (g - l) * f.sat;
        b = l + (b - l) * f.sat;
      }
      if (f.contrast !== 1) {
        r = (r - 128) * f.contrast + 128;
        g = (g - 128) * f.contrast + 128;
        b = (b - 128) * f.contrast + 128;
      }
      if (f.bright !== 1) {
        r *= f.bright;
        g *= f.bright;
        b *= f.bright;
      }
    }
    data[i] = clamp255(r * f.tint[0]);
    data[i + 1] = clamp255(g * f.tint[1]);
    data[i + 2] = clamp255(b * f.tint[2]);
  }
}

// ---- frames ---------------------------------------------------------------------------------

export type FrameId = 'none' | 'polaroid' | 'film' | 'postcard';

export interface FrameDef {
  id: FrameId;
  bengali: string;
  english: string;
}

export const FRAME_DEFS: readonly FrameDef[] = [
  { id: 'postcard', bengali: 'পোস্টকার্ড', english: 'Postcard border' },
  { id: 'polaroid', bengali: 'পোলারয়েড', english: 'Polaroid' },
  { id: 'film', bengali: 'ফিল্মের ফিতে', english: 'Film strip' },
  { id: 'none', bengali: 'ফ্রেম ছাড়া', english: 'No frame' },
];

/** Minimal 2D context surface used by `drawFrame` (so it can be tested with a recorder). */
export interface Ctx2D {
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  textAlign: CanvasTextAlign;
  font: string;
  fillRect(x: number, y: number, w: number, h: number): void;
  strokeRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number): void;
}

export const FRAME_CAPTION = 'কলকাতার স্মৃতি · Memories of Kolkata';

/**
 * Paints the frame ON TOP of the picture (it covers the edges, so no re-scaling is needed).
 * `font` is the font family string for captions.
 */
export function drawFrame(g: Ctx2D, id: FrameId, w: number, h: number, font: string): void {
  const b = Math.round(Math.min(w, h) * 0.02);
  if (id === 'none') return;
  if (id === 'postcard') {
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
    g.font = `700 ${b * 3.2}px ${font}`;
    g.fillText(FRAME_CAPTION, w / 2, h - b * 2.4);
    return;
  }
  if (id === 'polaroid') {
    const side = b * 2.5;
    const bottom = b * 9;
    g.fillStyle = '#fbfaf4';
    g.fillRect(0, 0, w, side);
    g.fillRect(0, 0, side, h);
    g.fillRect(w - side, 0, side, h);
    g.fillRect(0, h - bottom, w, bottom);
    g.strokeStyle = 'rgba(0,0,0,0.25)';
    g.lineWidth = Math.max(1, b * 0.15);
    g.strokeRect(side, side, w - 2 * side, h - side - bottom);
    g.fillStyle = '#3a3a3a';
    g.textAlign = 'center';
    g.font = `italic ${b * 2.6}px ${font}`;
    g.fillText(FRAME_CAPTION, w / 2, h - bottom / 2 + b);
    return;
  }
  // film strip: black bars top and bottom with sprocket holes and frame numbers
  const bar = b * 4.5;
  g.fillStyle = '#0c0c0c';
  g.fillRect(0, 0, w, bar);
  g.fillRect(0, h - bar, w, bar);
  g.fillStyle = '#e9e2cf';
  const hole = b * 1.5;
  const gap = hole * 2.1;
  for (let x = gap / 2; x + hole < w; x += gap) {
    g.fillRect(x, (bar - hole) / 2, hole, hole);
    g.fillRect(x, h - bar + (bar - hole) / 2, hole, hole);
  }
  g.fillStyle = '#f0b400';
  g.textAlign = 'left';
  g.font = `700 ${b * 1.4}px ${font}`;
  g.fillText('KODAK 400 · KOLKATA', b * 2, h - bar - b * 0.6);
}

/** CSS for the live overlay element (#photo-frame) per frame. */
export function frameOverlayCss(id: FrameId): string {
  switch (id) {
    case 'none':
      return 'box-shadow:none;';
    case 'polaroid':
      return 'box-shadow:inset 0 0 0 18px #fbfaf4, inset 0 -90px 0 0 #fbfaf4, inset 0 0 0 19px rgba(0,0,0,.25);';
    case 'film':
      return 'box-shadow:inset 0 46px 0 0 #0c0c0c, inset 0 -46px 0 0 #0c0c0c;';
    default:
      return 'box-shadow:inset 0 0 0 14px #f4efe0, inset 0 0 0 18px #8e1b1b, inset 0 0 0 22px #f4efe0;';
  }
}

export function nextIndex(i: number, dir: number, len: number): number {
  return (((i + dir) % len) + len) % len;
}
