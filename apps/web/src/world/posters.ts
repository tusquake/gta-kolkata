import * as THREE from 'three';
import { BENGALI_FONT } from '../ui/fonts';
import { mulberry32 } from './random';

/**
 * Hand-painted hoarding atlas: cinema posters (original fictional Bengali film titles), wall
 * advertisements (fictional products, no tobacco) and cinema / institution name boards.
 * Layout is fixed so geometry can be built without touching the DOM (node tests).
 */
export const POSTER_ATLAS = { w: 2048, h: 1152 };
export const FILM_COUNT = 8;
export const AD_COUNT = 8;
export const HALL_COUNT = 4;
export const INSTITUTION_COUNT = 4;

export type PosterKind = 'film' | 'ad' | 'hall' | 'institution';

/** Pixel rectangle (x, y, w, h; y down) of one poster in the atlas. */
function pixelRect(kind: PosterKind, i: number): [number, number, number, number] {
  switch (kind) {
    case 'film':
      return [(i % 4) * 256, Math.floor(i / 4) * 384, 256, 384];
    case 'ad':
      return [1024 + (i % 2) * 512, Math.floor(i / 2) * 192, 512, 192];
    case 'hall':
      return [i * 512, 768, 512, 192];
    case 'institution':
      return [i * 512, 960, 512, 192];
  }
}

/** UV rectangle [u0, v0, u1, v1] (v up) of a poster. */
export function posterUV(kind: PosterKind, i: number): [number, number, number, number] {
  const [x, y, w, h] = pixelRect(kind, i);
  const { w: W, h: H } = POSTER_ATLAS;
  return [(x + 1) / W, 1 - (y + h - 1) / H, (x + w - 1) / W, 1 - (y + 1) / H];
}

export const FILM_TITLES: [string, string][] = [
  ['বৃষ্টির শহর', 'City of Rain'],
  ['শেষ ট্রামের গান', 'Last Tram Song'],
  ['ঘুড়ির আকাশ', 'Sky of Kites'],
  ['হাওড়ার রাত', 'A Night in Howrah'],
  ['চায়ের পেয়ালায় ঝড়', 'Storm in a Teacup'],
  ['পুজোর ছুটি', 'Puja Holidays'],
  ['অচেনা গলি', 'The Strange Lane'],
  ['রূপালি নদী', 'Silver River'],
];
export const AD_TEXT: [string, string, string, string][] = [
  ['সুধাময় ঘি', 'খাঁটি, সুগন্ধি', '#f3c13a', '#7a1010'],
  ['মৌসুমী সাবান', 'নরম ও সতেজ', '#e8508c', '#fff7e0'],
  ['আলো ব্যাটারি', 'দীর্ঘস্থায়ী আলো', '#1d4f91', '#ffe680'],
  ['গঙ্গা চা', 'কড়া লিকার', '#2f6b3a', '#fff3c4'],
  ['দৃঢ় সিমেন্ট', 'শক্ত ভিত', '#8a8f94', '#1b1b1b'],
  ['মধুমিতা মশলা', 'ঘরোয়া স্বাদ', '#d4501c', '#fff1c4'],
  ['রোদ্দুর ছাতা', 'রোদ বৃষ্টিতে', '#0f7a86', '#ffffff'],
  ['তারা ডাল', 'পুষ্টিকর', '#f0b429', '#3a1010'],
];
export const HALL_NAMES = ['ছায়াবাণী', 'নবরূপা', 'আলোছায়া', 'স্বপ্নপুরী'];
export const INSTITUTION_NAMES = [
  'প্রগতি বিদ্যাপীঠ',
  'আদর্শ বিদ্যালয়',
  'সরস্বতী বিদ্যামন্দির',
  'নবীন মহাবিদ্যালয়',
];

const font = (w: string, px: number) => `${w} ${px}px ${BENGALI_FONT}`;

function stroked(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fill: string,
  maxW: number,
  outline = '#1a0d05',
) {
  g.lineJoin = 'round';
  g.lineWidth = 7;
  g.strokeStyle = outline;
  g.strokeText(text, x, y, maxW);
  g.fillStyle = fill;
  g.fillText(text, x, y, maxW);
}

function drawFilm(g: CanvasRenderingContext2D, i: number, rng: () => number) {
  const W = 256;
  const H = 384;
  const hue = (i * 47 + 20) % 360;
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, `hsl(${hue},70%,38%)`);
  bg.addColorStop(0.55, `hsl(${(hue + 40) % 360},80%,58%)`);
  bg.addColorStop(1, `hsl(${(hue + 200) % 360},50%,16%)`);
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // Sun / moon disc.
  g.fillStyle = 'rgba(255,240,190,0.9)';
  g.beginPath();
  g.arc(60 + rng() * 140, 110 + rng() * 40, 34 + rng() * 14, 0, Math.PI * 2);
  g.fill();
  // Skyline or bridge truss silhouette.
  g.fillStyle = 'rgba(15,10,20,0.85)';
  if (i % 3 === 0) {
    g.fillRect(0, 232, W, 5);
    g.strokeStyle = 'rgba(15,10,20,0.85)';
    g.lineWidth = 3;
    for (let x = 0; x < W; x += 24) {
      g.beginPath();
      g.moveTo(x, 232);
      g.lineTo(x + 12, 190 - Math.abs(x - 128) * 0.2);
      g.lineTo(x + 24, 232);
      g.stroke();
    }
  } else {
    let x = 0;
    while (x < W) {
      const bw = 18 + rng() * 26;
      g.fillRect(x, 220 - rng() * 60, bw, 200);
      x += bw + 2;
    }
  }
  // Two painted silhouettes (figures) with simple shapes.
  for (let k = 0; k < 2; k++) {
    const fx = 70 + k * 100 + (rng() - 0.5) * 20;
    g.fillStyle = k ? '#2b1d3a' : '#4a1d1d';
    g.beginPath();
    g.ellipse(fx, 270, 22, 46, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f0c9a0';
    g.beginPath();
    g.arc(fx, 214, 15, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#1a1010';
    g.beginPath();
    g.arc(fx, 208, 15, Math.PI, 0);
    g.fill();
  }
  if (i % 2) {
    g.strokeStyle = '#ffd54a'; // umbrella
    g.fillStyle = '#c1272d';
    g.beginPath();
    g.arc(128, 196, 44, Math.PI, 0);
    g.fill();
    g.beginPath();
    g.moveTo(128, 196);
    g.lineTo(128, 262);
    g.lineWidth = 3;
    g.stroke();
  }
  // Rain / sparkle strokes.
  g.strokeStyle = 'rgba(255,255,255,0.25)';
  g.lineWidth = 1.5;
  for (let k = 0; k < 40; k++) {
    const rx = rng() * W;
    const ry = rng() * 300;
    g.beginPath();
    g.moveTo(rx, ry);
    g.lineTo(rx - 5, ry + 16);
    g.stroke();
  }
  // Title and tagline.
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.font = font('bold', 38);
  stroked(g, FILM_TITLES[i]![0], W / 2, 330, '#ffe27a', W - 20);
  g.font = font('bold', 15);
  g.fillStyle = '#ffffff';
  g.fillText(FILM_TITLES[i]![1].toUpperCase(), W / 2, 358, W - 24);
  // Border.
  g.strokeStyle = '#f5e6b8';
  g.lineWidth = 5;
  g.strokeRect(3, 3, W - 6, H - 6);
}

function drawAd(g: CanvasRenderingContext2D, i: number) {
  const W = 512;
  const H = 192;
  const [title, tag, bg, fg] = AD_TEXT[i]!;
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = fg;
  g.lineWidth = 6;
  g.strokeRect(8, 8, W - 16, H - 16);
  g.lineWidth = 2;
  g.strokeRect(16, 16, W - 32, H - 32);
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.font = font('bold', 66);
  stroked(g, title, W / 2, 100, fg, W - 70, 'rgba(0,0,0,0.45)');
  g.font = font('bold', 28);
  g.fillStyle = fg;
  g.fillText(tag, W / 2, 148, W - 80);
  // Brush-stroke flourish.
  g.strokeStyle = fg;
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(60, 162);
  g.quadraticCurveTo(256, 176, 452, 162);
  g.stroke();
}

function drawBoard(
  g: CanvasRenderingContext2D,
  text: string,
  bg: string,
  fg: string,
  trim: string,
) {
  const W = 512;
  const H = 192;
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = trim;
  g.lineWidth = 8;
  g.strokeRect(6, 6, W - 12, H - 12);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = font('bold', 78);
  stroked(g, text, W / 2, H / 2 + 4, fg, W - 50, 'rgba(0,0,0,0.5)');
}

let shared: THREE.CanvasTexture | null = null;
/** One shared atlas texture for building hoardings and free-standing billboards. */
export function sharedPosterTexture(): THREE.CanvasTexture {
  return (shared ??= createPosterTexture());
}

/** Draws the whole atlas (needs the DOM). Prefer `sharedPosterTexture`. */
export function createPosterTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = POSTER_ATLAS.w;
  c.height = POSTER_ATLAS.h;
  const g = c.getContext('2d')!;
  g.fillStyle = '#444';
  g.fillRect(0, 0, c.width, c.height);
  const rng = mulberry32(4242);
  const cell = (kind: PosterKind, i: number, draw: () => void) => {
    const [x, y, w, h] = pixelRect(kind, i);
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.translate(x, y);
    draw();
    g.restore();
  };
  for (let i = 0; i < FILM_COUNT; i++) cell('film', i, () => drawFilm(g, i, rng));
  for (let i = 0; i < AD_COUNT; i++) cell('ad', i, () => drawAd(g, i));
  const hallPaint: [string, string, string][] = [
    ['#7a1020', '#ffe27a', '#f5e6b8'],
    ['#10305a', '#fff3c4', '#e0a800'],
    ['#143d2a', '#ffd9e0', '#f5e6b8'],
    ['#3a1a5a', '#ffe27a', '#ffffff'],
  ];
  HALL_NAMES.forEach((n, i) => cell('hall', i, () => drawBoard(g, n, ...hallPaint[i]!)));
  INSTITUTION_NAMES.forEach((n, i) =>
    cell('institution', i, () => drawBoard(g, n, '#f4efe0', '#1b3a6b', '#1b3a6b')),
  );
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
