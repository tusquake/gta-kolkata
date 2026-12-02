import * as THREE from 'three';
import { BENGALI_FONT } from '../ui/fonts';
import { mulberry32 } from './random';

/** Bay width and storey height in metres: one texture tile = 4 bays x 4 storeys. */
export const BAY = 4;
export const STOREY = 3.4;
export const SHOP_H = 3.8;

export interface TexPair {
  map: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
}

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function tex(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Damp streaks, mildew and peeling paint over a rectangle (the "tired colonial" look). */
function weather(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  rng: () => number,
) {
  // Rain streaks running down from sills and the cornice.
  for (let i = 0; i < 7; i++) {
    const sx = x + rng() * w;
    const sw = 4 + rng() * 14;
    const grad = g.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, `rgba(35,45,30,${0.1 + rng() * 0.18})`);
    grad.addColorStop(1, 'rgba(35,45,30,0)');
    g.fillStyle = grad;
    g.fillRect(sx, y, sw, h * (0.4 + rng() * 0.6));
  }
  // Peeling patches exposing brick/plaster.
  for (let i = 0; i < 5; i++) {
    const px = x + rng() * w;
    const py = y + rng() * h;
    const r = 5 + rng() * 16;
    g.fillStyle = rng() < 0.6 ? 'rgba(150,80,55,0.55)' : 'rgba(200,190,170,0.5)';
    g.beginPath();
    g.moveTo(px, py);
    for (let k = 1; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      const rr = r * (0.5 + rng() * 0.7);
      g.lineTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr * 0.8);
    }
    g.closePath();
    g.fill();
  }
  // Fine grime.
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(60,55,45,${rng() * 0.12})`;
    g.fillRect(x + rng() * w, y + rng() * h, 2 + rng() * 3, 2 + rng() * 3);
  }
}

/**
 * Upper-storey facade tile (4 bays x 4 storeys): peeling plaster, damp stains, green louvred
 * shutters, arched and flat windows, and iron balcony rails. Lit windows go in the emissive map.
 */
export function createFacadeTextures(): TexPair {
  const rng = mulberry32(1947);
  const S = 512;
  const cell = S / 4;
  const [c, g] = canvas(S, S);
  const [ce, ge] = canvas(S, S);
  g.fillStyle = '#f1ece0';
  g.fillRect(0, 0, S, S);
  ge.fillStyle = '#000';
  ge.fillRect(0, 0, S, S);

  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const x = col * cell;
      const y = row * cell;
      weather(g, x, y, cell, cell, rng);
      // Cornice line and sill.
      g.fillStyle = 'rgba(255,252,240,0.9)';
      g.fillRect(x, y, cell, 7);
      g.fillStyle = 'rgba(80,70,55,0.35)';
      g.fillRect(x, y + 7, cell, 3);
      // Window.
      const wx = x + 26;
      const wy = y + 22;
      const ww = cell - 52;
      const wh = cell - 44;
      const arched = rng() < 0.4;
      g.fillStyle = '#d8d0bd'; // frame
      g.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
      g.fillStyle = '#1d2227'; // dark glass
      if (arched) {
        g.beginPath();
        g.moveTo(wx, wy + wh);
        g.lineTo(wx, wy + 18);
        g.quadraticCurveTo(wx + ww / 2, wy - 10, wx + ww, wy + 18);
        g.lineTo(wx + ww, wy + wh);
        g.fill();
      } else g.fillRect(wx, wy, ww, wh);

      const state = rng();
      const lit = state > 0.45 && rng() < 0.55;
      if (lit) {
        ge.fillStyle = rng() < 0.7 ? '#ffd58a' : '#cfe8ff';
        ge.fillRect(wx + 3, wy + 3, ww - 6, wh - 6);
        g.fillStyle = '#6b5a38';
        g.fillRect(wx + 3, wy + 3, ww - 6, wh - 6);
      }
      // Green louvred shutters: closed (both leaves), half open, or open.
      const leaf = (lx: number) => {
        g.fillStyle = rng() < 0.85 ? '#3d6a48' : '#7a4b2a';
        g.fillRect(lx, wy - 1, ww / 2 + 1, wh + 2);
        g.fillStyle = 'rgba(0,0,0,0.28)';
        for (let ly = wy + 4; ly < wy + wh; ly += 6) g.fillRect(lx + 2, ly, ww / 2 - 3, 2);
      };
      if (state < 0.3) {
        leaf(wx);
        leaf(wx + ww / 2);
      } else if (state < 0.6) leaf(rng() < 0.5 ? wx : wx + ww / 2);
      else {
        // open shutters fold flat against the wall
        g.fillStyle = '#3d6a48';
        g.fillRect(wx - 14, wy, 11, wh);
        g.fillRect(wx + ww + 3, wy, 11, wh);
      }
      // Balcony rail on some lower cells.
      if (rng() < 0.3) {
        g.strokeStyle = '#1b1b1b';
        g.lineWidth = 2;
        const by = y + cell - 20;
        g.strokeRect(x + 14, by, cell - 28, 16);
        for (let bx = x + 22; bx < x + cell - 18; bx += 8) {
          g.beginPath();
          g.moveTo(bx, by);
          g.lineTo(bx, by + 16);
          g.stroke();
        }
      }
    }
  }
  g.fillStyle = '#8a857a'; // plain concrete texel, used by roofs and trim
  g.fillRect(0, 0, 10, 10);
  ge.fillStyle = '#000';
  ge.fillRect(0, 0, 10, 10);
  return { map: tex(c), emissive: tex(ce) };
}

/** Number of distinct shop bays in the shop texture (a building picks a run of consecutive bays). */
export const SHOP_BAYS = 24;

export type ShopKind =
  | 'sweets'
  | 'pharmacy'
  | 'tea'
  | 'cafe'
  | 'books'
  | 'textile'
  | 'hardware'
  | 'fruit'
  | 'general';

export interface ShopSpec {
  bn: string;
  en: string;
  kind: ShopKind;
}

/** Original (fictional) shop names, in pairs so a two-bay corner shop stays one business type. */
export const SHOPS: ShopSpec[] = [
  { bn: 'মিষ্টি মুখ', en: 'MISHTI MUKH', kind: 'sweets' },
  { bn: 'গাঙ্গুলী সুইটস', en: 'GANGULY SWEETS', kind: 'sweets' },
  { bn: 'নলেন ভাণ্ডার', en: 'NOLEN BHANDAR', kind: 'sweets' },
  { bn: 'রসগোল্লা ঘর', en: 'ROSOGOLLA GHAR', kind: 'sweets' },
  { bn: 'আরোগ্য ফার্মেসি', en: 'AROGYA PHARMACY', kind: 'pharmacy' },
  { bn: 'সেবা মেডিকেল হল', en: 'SEBA MEDICAL HALL', kind: 'pharmacy' },
  { bn: 'চা-এর দোকান', en: 'CHA-ER DOKAN', kind: 'tea' },
  { bn: 'চায়ের আড্ডা', en: 'CHAYER ADDA', kind: 'tea' },
  { bn: 'কলকাতা কফি হাউস', en: 'KOLKATA COFFEE HOUSE', kind: 'cafe' },
  { bn: 'আড্ডা ক্যাফে', en: 'ADDA CAFE', kind: 'cafe' },
  { bn: 'বই ঘর', en: 'BOI GHAR', kind: 'books' },
  { bn: 'নতুন বইয়ের দোকান', en: 'NOTUN BOI', kind: 'books' },
  { bn: 'পুঁথি ঘর', en: 'PUNTHI GHAR', kind: 'books' },
  { bn: 'কলেজ বুক স্টল', en: 'COLLEGE BOOK STALL', kind: 'books' },
  { bn: 'তাঁতের শাড়ি', en: 'TANTER SHARI', kind: 'textile' },
  { bn: 'বসন্ত বস্ত্রালয়', en: 'BOSHONTO BASTRALOY', kind: 'textile' },
  { bn: 'রূপসী বস্ত্র', en: 'ROOPOSHI BASTRA', kind: 'textile' },
  { bn: 'শাড়ি মহল', en: 'SHARI MAHAL', kind: 'textile' },
  { bn: 'মা তারা স্টোর', en: 'MAA TARA STORE', kind: 'hardware' },
  { bn: 'বাসনের দোকান', en: 'BASHON BHANDAR', kind: 'hardware' },
  { bn: 'ফলের আড়ত', en: 'PHOLER ARAT', kind: 'fruit' },
  { bn: 'ফুলের দোকান', en: 'PHULER DOKAN', kind: 'fruit' },
  { bn: 'শ্রী লক্ষ্মী ভাণ্ডার', en: 'SREE LAKSHMI BHANDAR', kind: 'general' },
  { bn: 'মুদির দোকান', en: 'MUDIR DOKAN', kind: 'general' },
];

/** First bay index of every business type pair (all bays 2k and 2k+1 share a kind). */
export function shopBaysOf(kind: ShopKind): number[] {
  const out: number[] = [];
  for (let i = 0; i + 1 < SHOP_BAYS; i += 2)
    if (SHOPS[i]!.kind === kind && SHOPS[i + 1]!.kind === kind) out.push(i);
  return out;
}

/** Sign board paint (background, lettering, border): faded hand-painted combinations. */
const SIGN_PAINT: [string, string, string][] = [
  ['#a82a1c', '#fff1c4', '#f4c542'],
  ['#1d4f91', '#ffffff', '#f2d16b'],
  ['#2f6b3a', '#fff6d2', '#ffffff'],
  ['#f0b429', '#3a1010', '#7a1c1c'],
  ['#5c2a7a', '#ffe6a8', '#ffffff'],
  ['#0f7a86', '#ffffff', '#ffd54a'],
  ['#d4501c', '#fff8e0', '#2b1a10'],
  ['#faf3dc', '#9b1c1c', '#1f4e8c'],
  ['#1b1b1b', '#ffd23f', '#e4572e'],
];

const BAY_PX = 160;

function shopInterior(
  g: CanvasRenderingContext2D,
  ge: CanvasRenderingContext2D,
  kind: ShopKind,
  x: number,
  y: number,
  w: number,
  h: number,
  rng: () => number,
) {
  const closed = rng() < 0.18 && kind !== 'tea' && kind !== 'sweets';
  if (closed) {
    g.fillStyle = '#8d9196';
    g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    for (let yy = y + 3; yy < y + h; yy += 5) g.fillRect(x, yy, w, 2);
    g.fillStyle = '#2b2b2b';
    g.fillRect(x + w / 2 - 3, y + h - 10, 6, 6);
    g.fillStyle = 'rgba(90,50,20,0.25)';
    g.fillRect(x + rng() * w * 0.6, y, w * 0.25, h);
    return;
  }
  g.fillStyle = '#2a2018';
  g.fillRect(x, y, w, h);
  ge.fillStyle = kind === 'pharmacy' ? '#d8f2e0' : kind === 'cafe' ? '#ffcf8a' : '#ffb454';
  ge.fillRect(x + 3, y + 3, w - 6, h - 6);
  const col = (a: string[]) => a[Math.floor(rng() * a.length)]!;
  if (kind === 'sweets') {
    g.fillStyle = '#e7dfd0';
    g.fillRect(x + 3, y + h * 0.55, w - 6, h * 0.45); // glass counter
    for (let k = 0; k < 7; k++) {
      g.fillStyle = col(['#f4e9d0', '#e5a43a', '#f0c0c8', '#fff7e8', '#c9822d']);
      g.beginPath();
      g.arc(x + 12 + k * ((w - 24) / 6), y + h * 0.5 + (k % 2) * 4, 7, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#f1ece0';
    g.fillRect(x + 8, y + 8, 18, 22); // hanging tray
    for (let k = 0; k < 4; k++) {
      g.fillStyle = col(['#d6892a', '#f7e2b0', '#e8b4bc']);
      g.fillRect(x + w - 40, y + 10 + k * 14, 32, 8);
    }
  } else if (kind === 'pharmacy') {
    g.fillStyle = '#e8f1ec';
    g.fillRect(x + 4, y + 4, w - 8, 6);
    for (let r = 0; r < 3; r++) {
      g.fillStyle = '#c7d1cc';
      g.fillRect(x + 4, y + 16 + r * 15, w - 8, 3);
      for (let k = 0; k < 9; k++) {
        g.fillStyle = col(['#ffffff', '#2e9e5b', '#3a77c8', '#e8e8e8', '#f0b43a']);
        g.fillRect(x + 7 + k * ((w - 16) / 9), y + 6 + r * 15 + 1, 7, 9);
      }
    }
    g.fillStyle = '#1f9d55'; // plain green cross
    g.fillRect(x + w - 24, y + h - 24, 16, 5);
    g.fillRect(x + w - 18.5, y + h - 29.5, 5, 16);
  } else if (kind === 'tea' || kind === 'cafe') {
    g.fillStyle = '#6b4a2b';
    g.fillRect(x + 3, y + h * 0.62, w - 6, 5); // bench
    for (let k = 0; k < 6; k++) {
      g.fillStyle = col(['#b5603a', '#d8c7a8', '#a0522d']);
      g.fillRect(x + 10 + k * ((w - 24) / 6), y + h * 0.62 - 9, 6, 8); // clay cups
    }
    g.fillStyle = '#9aa0a6';
    g.beginPath();
    g.ellipse(x + w * 0.3, y + h * 0.45, 14, 9, 0, 0, Math.PI * 2); // kettle
    g.fill();
    g.fillRect(x + w * 0.3 + 10, y + h * 0.43, 12, 3);
    if (kind === 'cafe') {
      g.fillStyle = '#7a4a22';
      for (let k = 0; k < 3; k++) g.fillRect(x + 8 + k * 38, y + h * 0.72, 30, 14); // tables
    }
  } else if (kind === 'books') {
    for (let r = 0; r < 4; r++) {
      g.fillStyle = '#4a3624';
      g.fillRect(x + 3, y + 14 + r * 14, w - 6, 2);
      let bx = x + 5;
      while (bx < x + w - 10) {
        const bw = 3 + rng() * 5;
        g.fillStyle = col(['#c1272d', '#1d4f91', '#2f6b3a', '#e0a800', '#f4efe0', '#6a1b9a']);
        g.fillRect(bx, y + 2 + r * 14, bw, 11);
        bx += bw + 0.5;
      }
    }
  } else if (kind === 'textile') {
    for (let k = 0; k < 6; k++) {
      g.fillStyle = col(['#c2185b', '#f9a825', '#1565c0', '#2e7d32', '#ffffff', '#d84315']);
      g.fillRect(x + 6 + k * ((w - 12) / 6), y + 4, (w - 12) / 6 - 2, h * 0.68);
      g.fillStyle = 'rgba(255,215,0,0.7)';
      g.fillRect(x + 6 + k * ((w - 12) / 6), y + 4 + h * 0.6, (w - 12) / 6 - 2, 3); // zari border
    }
  } else if (kind === 'hardware') {
    for (let k = 0; k < 8; k++) {
      g.fillStyle = col(['#c9a227', '#b0b4b8', '#d9b34a', '#9aa0a6']);
      g.beginPath();
      g.arc(x + 12 + (k % 4) * ((w - 24) / 3), y + 14 + Math.floor(k / 4) * 24, 8, 0, Math.PI * 2);
      g.fill();
    }
  } else if (kind === 'fruit') {
    for (let k = 0; k < 10; k++) {
      g.fillStyle = col(['#f57c00', '#fdd835', '#e53935', '#8bc34a', '#ff9800']);
      g.beginPath();
      g.arc(
        x + 10 + (k % 5) * ((w - 20) / 4),
        y + h * 0.62 + Math.floor(k / 5) * 9,
        6,
        0,
        Math.PI * 2,
      );
      g.fill();
    }
    g.strokeStyle = '#f9a825';
    g.lineWidth = 4;
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      g.moveTo(x + 8 + k * 30, y + 2);
      g.quadraticCurveTo(x + 14 + k * 30, y + 40, x + 8 + k * 30, y + 60);
      g.stroke(); // marigold garlands
    }
  } else {
    for (let r = 0; r < 3; r++) {
      g.fillStyle = '#5b4630';
      g.fillRect(x + 4, y + 8 + r * 16, w - 8, 3);
      for (let k = 0; k < 9; k++) {
        g.fillStyle = col(['#e53935', '#fdd835', '#43a047', '#1e88e5', '#fb8c00', '#ec407a']);
        g.fillRect(x + 8 + k * ((w - 16) / 9), y + r * 16 + 1, 8, 8);
      }
    }
  }
}

/**
 * Ground-floor shopfronts: 24 bays (12 business types x 2 names) of hand-painted Bengali
 * signboards, shutters and goods. A building maps a run of consecutive bays onto its wall.
 */
export function createShopTextures(): TexPair {
  const rng = mulberry32(1905);
  const W = BAY_PX * SHOP_BAYS;
  const H = BAY_PX;
  const [c, g] = canvas(W, H);
  const [ce, ge] = canvas(W, H);
  g.fillStyle = '#e8e0cf';
  g.fillRect(0, 0, W, H);
  ge.fillStyle = '#000';
  ge.fillRect(0, 0, W, H);

  for (let bay = 0; bay < SHOP_BAYS; bay++) {
    const spec = SHOPS[bay]!;
    const x = bay * BAY_PX;
    const cell = BAY_PX;
    weather(g, x, 0, cell, H, rng);
    // Painted signboard with a hand-lettered look (slight tilt, painted outline, drips).
    const paint = SIGN_PAINT[(bay * 5 + Math.floor(rng() * 4)) % SIGN_PAINT.length]!;
    const sh = 56;
    g.fillStyle = paint[0];
    g.fillRect(x + 5, 5, cell - 10, sh);
    g.strokeStyle = paint[2];
    g.lineWidth = 2;
    g.strokeRect(x + 8, 8, cell - 16, sh - 6);
    g.save();
    g.translate(x + cell / 2, 5 + sh / 2);
    g.rotate((rng() - 0.5) * 0.03);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const maxW = cell - 24;
    let size = 30;
    g.font = `bold ${size}px ${BENGALI_FONT}`;
    const words = spec.bn.split(' ');
    const lines: string[] =
      g.measureText(spec.bn).width > maxW && words.length > 1
        ? [
            words.slice(0, Math.ceil(words.length / 2)).join(' '),
            words.slice(Math.ceil(words.length / 2)).join(' '),
          ]
        : [spec.bn];
    if (lines.length === 2) size = 21;
    g.font = `bold ${size}px ${BENGALI_FONT}`;
    lines.forEach((ln, li) => {
      const ly = lines.length === 2 ? (li - 0.5) * 21 - 3 : -4;
      g.lineJoin = 'round';
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(0,0,0,0.35)';
      g.strokeText(ln, 1.5, ly + 1.5, maxW);
      g.fillStyle = paint[1];
      g.fillText(ln, 0, ly, maxW);
    });
    g.font = `bold 9px ${BENGALI_FONT}`;
    g.fillStyle = paint[2];
    g.fillText(spec.en, 0, sh / 2 - 7, maxW);
    g.restore();
    for (let k = 0; k < 4; k++) {
      g.fillStyle = 'rgba(40,20,10,0.28)'; // paint drips
      g.fillRect(x + 12 + rng() * (cell - 24), 5 + sh, 1.5, 3 + rng() * 9);
    }

    const ox = x + 10;
    const oy = sh + 12;
    const ow = cell - 20;
    const oh = H - oy - 3;
    shopInterior(g, ge, spec.kind, ox, oy, ow, oh, rng);
    // Rusted pillar between bays.
    g.fillStyle = '#cfc7b4';
    g.fillRect(x, 0, 5, H);
  }
  g.fillStyle = '#8a857a';
  g.fillRect(0, 0, 10, 10);
  ge.fillStyle = '#000';
  ge.fillRect(0, 0, 10, 10);
  return { map: tex(c), emissive: tex(ce) };
}

/** Deco atlas cells (4 x 4, 128 px each). `deco(i)` gives the UV rectangle of a cell. */
export const DECO = {
  plain: 0,
  clock: 1,
  lace: 2,
  blueWhite: 3,
  tile: 4,
  archDoor: 5,
  plants: 6,
  laundry: 7,
  garland: 8,
  net: 9,
  tin: 10,
  lattice: 11,
  flutes: 12,
  brick: 13,
  ruin: 14,
  archWindow: 15,
  archFrame: 16,
} as const;

/** UV rectangle [u0, v0, u1, v1] (v up) of an atlas cell, inset to avoid bleeding. */
export function atlasCell(
  i: number,
  cols = 4,
  rows = 4,
  inset = 0.004,
): [number, number, number, number] {
  const col = i % cols;
  const row = Math.floor(i / cols);
  return [
    col / cols + inset,
    1 - (row + 1) / rows + inset,
    (col + 1) / cols - inset,
    1 - row / rows - inset,
  ];
}

/** Atlas of decorative cut-out and painted details shared by every archetype. */
export function createDecoTexture(): THREE.CanvasTexture {
  const rng = mulberry32(777);
  const C = 128;
  const [c, g] = canvas(C * 4, C * 5);
  const cell = (i: number): [number, number] => [(i % 4) * C, Math.floor(i / 4) * C];
  {
    const [x, y] = cell(DECO.plain);
    g.fillStyle = '#ffffff';
    g.fillRect(x, y, C, C);
  }
  {
    const [x, y] = cell(DECO.clock);
    g.fillStyle = '#e9e2cf';
    g.fillRect(x, y, C, C);
    g.fillStyle = '#f7f3e6';
    g.beginPath();
    g.arc(x + 64, y + 64, 54, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#2a2a2a';
    g.lineWidth = 5;
    g.stroke();
    g.lineWidth = 3;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      g.beginPath();
      g.moveTo(x + 64 + Math.cos(a) * 44, y + 64 + Math.sin(a) * 44);
      g.lineTo(x + 64 + Math.cos(a) * 52, y + 64 + Math.sin(a) * 52);
      g.stroke();
    }
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(x + 64, y + 64);
    g.lineTo(x + 64 + 24, y + 64 - 28);
    g.stroke();
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x + 64, y + 64);
    g.lineTo(x + 64 - 10, y + 64 - 40);
    g.stroke();
  }
  {
    // Iron-lace railing: transparent background, black scrollwork between two rails.
    const [x, y] = cell(DECO.lace);
    g.strokeStyle = '#161616';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(x, y + 18);
    g.lineTo(x + C, y + 18);
    g.moveTo(x, y + C - 10);
    g.lineTo(x + C, y + C - 10);
    g.stroke();
    g.lineWidth = 3;
    for (let k = 0; k < 4; k++) {
      const cx = x + k * 32 + 16;
      g.beginPath();
      g.arc(cx - 8, y + 56, 12, 0, Math.PI * 2);
      g.arc(cx + 8, y + 56, 12, 0, Math.PI * 2);
      g.moveTo(cx, y + 18);
      g.lineTo(cx, y + C - 10);
      g.stroke();
      g.beginPath();
      g.arc(cx, y + 88, 9, 0, Math.PI * 2);
      g.stroke();
    }
  }
  {
    // Blue-and-white painted railing/kerb: alternating bands with a thin dark outline.
    const [x, y] = cell(DECO.blueWhite);
    for (let k = 0; k < 8; k++) {
      g.fillStyle = k % 2 ? '#f4f4f0' : '#1559b8';
      g.fillRect(x + k * 16, y, 16, C);
    }
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fillRect(x, y + C - 10, C, 10);
  }
  {
    const [x, y] = cell(DECO.tile);
    g.fillStyle = '#9c4a2a';
    g.fillRect(x, y, C, C);
    for (let r = 0; r < 12; r++) {
      for (let k = 0; k < 12; k++) {
        const v = rng();
        g.fillStyle = v < 0.4 ? '#b25a35' : v < 0.8 ? '#8a3f22' : '#5f6b3a';
        g.fillRect(x + k * 11 + (r % 2) * 5, y + r * 11, 9, 8);
      }
    }
  }
  {
    const [x, y] = cell(DECO.archDoor);
    g.fillStyle = '#17120f';
    g.beginPath();
    g.moveTo(x + 14, y + C);
    g.lineTo(x + 14, y + 52);
    g.quadraticCurveTo(x + 64, y - 22, x + C - 14, y + 52);
    g.lineTo(x + C - 14, y + C);
    g.fill();
    g.strokeStyle = '#efe6cf';
    g.lineWidth = 7;
    g.stroke();
  }
  {
    const [x, y] = cell(DECO.plants);
    for (let k = 0; k < 3; k++) {
      const px = x + 22 + k * 40;
      g.fillStyle = '#b5532c';
      g.beginPath();
      g.moveTo(px - 13, y + 84);
      g.lineTo(px + 13, y + 84);
      g.lineTo(px + 9, y + C - 6);
      g.lineTo(px - 9, y + C - 6);
      g.fill();
      for (let l = 0; l < 9; l++) {
        g.fillStyle = ['#2f7a35', '#4c9a3c', '#1f5f2c'][l % 3]!;
        g.beginPath();
        g.ellipse(
          px + (rng() - 0.5) * 22,
          y + 62 - rng() * 36,
          7,
          12,
          (rng() - 0.5) * 1.6,
          0,
          Math.PI * 2,
        );
        g.fill();
      }
      if (k !== 1) {
        g.fillStyle = k === 0 ? '#f6c027' : '#e8344e';
        for (let l = 0; l < 4; l++) {
          g.beginPath();
          g.arc(px + (rng() - 0.5) * 24, y + 40 + rng() * 30, 3.2, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
  }
  {
    // Laundry on a line: sarees and shirts in faded colours.
    const [x, y] = cell(DECO.laundry);
    g.strokeStyle = '#2a2a2a';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x, y + 8);
    g.lineTo(x + C, y + 8);
    g.stroke();
    let px = x + 3;
    while (px < x + C - 14) {
      const w = 12 + rng() * 16;
      const h = 30 + rng() * 60;
      g.fillStyle = ['#d94a4a', '#f3c13a', '#3e7bd0', '#ffffff', '#47a05a', '#e377a8', '#e9742c'][
        Math.floor(rng() * 7)
      ]!;
      g.fillRect(px, y + 9, w, h);
      g.fillStyle = 'rgba(0,0,0,0.12)';
      g.fillRect(px + w * 0.7, y + 9, w * 0.3, h);
      px += w + 2 + rng() * 4;
    }
  }
  {
    const [x, y] = cell(DECO.garland);
    for (let s = 0; s < 3; s++) {
      g.strokeStyle = '#f59e0b';
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(x + 6 + s * 40, y + 4);
      g.quadraticCurveTo(x + 20 + s * 40, y + 100, x + 6 + s * 40, y + C - 4);
      g.stroke();
      g.strokeStyle = '#ffd54a';
      g.lineWidth = 3;
      g.stroke();
    }
  }
  {
    // Green safety netting on bamboo scaffolding.
    const [x, y] = cell(DECO.net);
    g.fillStyle = 'rgba(70,120,70,0.55)';
    g.fillRect(x, y, C, C);
    g.strokeStyle = 'rgba(30,60,30,0.9)';
    g.lineWidth = 1.5;
    for (let k = 0; k < C; k += 6) {
      g.beginPath();
      g.moveTo(x + k, y);
      g.lineTo(x + k, y + C);
      g.moveTo(x, y + k);
      g.lineTo(x + C, y + k);
      g.stroke();
    }
    g.strokeStyle = '#b89a52';
    g.lineWidth = 5;
    g.strokeRect(x + 2, y + 2, C - 4, C - 4);
  }
  {
    const [x, y] = cell(DECO.tin);
    g.fillStyle = '#9ca3a8';
    g.fillRect(x, y, C, C);
    for (let k = 0; k < C; k += 8) {
      g.fillStyle = k % 16 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.2)';
      g.fillRect(x + k, y, 4, C);
    }
    g.fillStyle = 'rgba(150,70,30,0.35)';
    for (let k = 0; k < 14; k++)
      g.fillRect(x + rng() * C, y + rng() * C, 6 + rng() * 14, 4 + rng() * 10);
  }
  {
    const [x, y] = cell(DECO.lattice);
    g.fillStyle = '#4a2f1a';
    g.fillRect(x, y, C, C);
    g.strokeStyle = '#8a5a30';
    g.lineWidth = 3;
    for (let k = 0; k <= C; k += 14) {
      g.beginPath();
      g.moveTo(x + k, y);
      g.lineTo(x + k, y + C);
      g.moveTo(x, y + k);
      g.lineTo(x + C, y + k);
      g.stroke();
    }
  }
  {
    const [x, y] = cell(DECO.flutes);
    g.fillStyle = '#f0e9d6';
    g.fillRect(x, y, C, C);
    for (let k = 0; k < C; k += 16) {
      g.fillStyle = 'rgba(80,70,50,0.28)';
      g.fillRect(x + k + 2, y, 4, C);
      g.fillStyle = 'rgba(255,255,255,0.4)';
      g.fillRect(x + k + 8, y, 3, C);
    }
  }
  {
    const [x, y] = cell(DECO.brick);
    g.fillStyle = '#a9553a';
    g.fillRect(x, y, C, C);
    for (let r = 0; r < 16; r++) {
      for (let k = 0; k < 8; k++) {
        g.fillStyle = rng() < 0.5 ? '#b8624a' : '#8d4630';
        g.fillRect(x + k * 16 + (r % 2) * 8, y + r * 8, 14, 6);
      }
    }
  }
  {
    const [x, y] = cell(DECO.ruin);
    g.fillStyle = '#6a5d4a';
    g.fillRect(x, y, C, C);
    for (let k = 0; k < 30; k++) {
      g.fillStyle = rng() < 0.5 ? 'rgba(40,60,30,0.5)' : 'rgba(150,80,55,0.45)';
      g.beginPath();
      g.ellipse(
        x + rng() * C,
        y + rng() * C,
        8 + rng() * 22,
        5 + rng() * 16,
        rng() * 3,
        0,
        Math.PI * 2,
      );
      g.fill();
    }
  }
  {
    const [x, y] = cell(DECO.archWindow);
    g.fillStyle = '#e8e0cc';
    g.beginPath();
    g.moveTo(x + 22, y + C - 6);
    g.lineTo(x + 22, y + 52);
    g.quadraticCurveTo(x + 64, y - 18, x + C - 22, y + 52);
    g.lineTo(x + C - 22, y + C - 6);
    g.fill();
    g.fillStyle = '#1b2127';
    g.beginPath();
    g.moveTo(x + 32, y + C - 12);
    g.lineTo(x + 32, y + 54);
    g.quadraticCurveTo(x + 64, y + 4, x + C - 32, y + 54);
    g.lineTo(x + C - 32, y + C - 12);
    g.fill();
    g.fillStyle = '#e8e0cc';
    g.fillRect(x + 62, y + 20, 4, C - 30);
  }
  {
    // Arch frame: wall-coloured spandrels around an arch-shaped opening (alpha cut-out).
    const [x, y] = cell(DECO.archFrame);
    g.fillStyle = '#f0e8d4';
    g.fillRect(x, y, C, C);
    g.strokeStyle = 'rgba(90,75,55,0.5)';
    g.lineWidth = 3;
    g.strokeRect(x + 1.5, y + 1.5, C - 3, C - 3);
    g.save();
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    g.moveTo(x + 14, y + C);
    g.lineTo(x + 14, y + 56);
    g.quadraticCurveTo(x + 64, y - 18, x + C - 14, y + 56);
    g.lineTo(x + C - 14, y + C);
    g.closePath();
    g.fill();
    g.restore();
  }
  const t = tex(c);
  t.anisotropy = 4;
  return t;
}
