import * as THREE from 'three';

/** A signboard label: Bengali script on top, romanised text underneath. */
export interface SignLabel {
  bengali: string;
  latin: string;
  bg: string;
  fg: string;
}

export interface SignPlacement {
  label: number;
  x: number;
  y: number;
  z: number;
  /** Rotation about y (0 faces +z). */
  rotY: number;
  w: number;
  h: number;
}

const CELL_W = 256;
const CELL_H = 80;
const COLS = 4;

/** Original (fictional) shop names. No real brands or logos. */
export const SIGN_LABELS: SignLabel[] = [
  { bengali: 'চায়ের দোকান', latin: 'Chai-er Dokan', bg: '#7a1f1f', fg: '#ffe9b0' },
  { bengali: 'মিষ্টির দোকান', latin: 'Mishti Ghar', bg: '#c2185b', fg: '#fff3e0' },
  { bengali: 'ফুচকা', latin: 'Phuchka', bg: '#e0a800', fg: '#2b1b00' },
  { bengali: 'ঝালমুড়ি', latin: 'Jhalmuri', bg: '#2e7d32', fg: '#f1ffe0' },
  { bengali: 'বইয়ের দোকান', latin: 'Boi Para', bg: '#1a3a6b', fg: '#ffffff' },
  { bengali: 'মাছের বাজার', latin: 'Macher Bazar', bg: '#0d6b7a', fg: '#e6fbff' },
  { bengali: 'পার্ক স্ট্রিট', latin: 'Park Street', bg: '#101010', fg: '#ff4fd8' },
  { bengali: 'কলকাতা কিচেন', latin: 'Kolkata Kitchen', bg: '#101010', fg: '#33f0ff' },
  { bengali: 'আড্ডা ক্যাফে', latin: 'Adda Cafe', bg: '#101010', fg: '#ffd23f' },
  { bengali: 'রসগোল্লা হাউস', latin: 'Rosogolla House', bg: '#101010', fg: '#7dff6b' },
  { bengali: 'ভিক্টোরিয়া', latin: 'Victoria Memorial', bg: '#f4f1e8', fg: '#1b1b1b' },
  { bengali: 'প্রিন্সেপ ঘাট', latin: 'Princep Ghat', bg: '#f4f1e8', fg: '#1b1b1b' },
  { bengali: 'সায়েন্স সিটি', latin: 'Science City', bg: '#0b1f3a', fg: '#7fe0ff' },
  { bengali: 'পুজো প্যান্ডেল', latin: 'Puja Pandal', bg: '#8e0000', fg: '#ffd700' },
  { bengali: 'শুভ শারদীয়া', latin: 'Shubho Sharodiya', bg: '#8e0000', fg: '#ffd700' },
  { bengali: 'গার্ডেন স্টেডিয়াম', latin: 'Garden Stadium', bg: '#0b3d1e', fg: '#ffffff' },
];

/** Draws every label into one canvas atlas (one texture, one draw call for all signs). */
export function createSignAtlas(labels: SignLabel[] = SIGN_LABELS): THREE.CanvasTexture {
  const rows = Math.ceil(labels.length / COLS);
  const canvas = document.createElement('canvas');
  canvas.width = COLS * CELL_W;
  canvas.height = rows * CELL_H;
  const g = canvas.getContext('2d')!;
  labels.forEach((l, i) => {
    const x = (i % COLS) * CELL_W;
    const y = Math.floor(i / COLS) * CELL_H;
    g.fillStyle = l.bg;
    g.fillRect(x, y, CELL_W, CELL_H);
    g.strokeStyle = l.fg;
    g.lineWidth = 3;
    g.strokeRect(x + 4, y + 4, CELL_W - 8, CELL_H - 8);
    g.fillStyle = l.fg;
    g.textAlign = 'center';
    g.font = `bold 34px "Noto Sans Bengali", "Hind Siliguri", "Kohinoor Bangla", system-ui, sans-serif`;
    g.fillText(l.bengali, x + CELL_W / 2, y + 40);
    g.font = `16px system-ui, sans-serif`;
    g.fillText(l.latin, x + CELL_W / 2, y + 66);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Merges all signs into a single mesh using atlas UVs. */
export function buildSignGeometry(
  placements: SignPlacement[],
  labelCount = SIGN_LABELS.length,
): THREE.BufferGeometry {
  const rows = Math.ceil(labelCount / COLS);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  placements.forEach((p, n) => {
    const col = p.label % COLS;
    const row = Math.floor(p.label / COLS);
    const u0 = col / COLS;
    const u1 = (col + 1) / COLS;
    const v1 = 1 - row / rows;
    const v0 = 1 - (row + 1) / rows;
    const c = Math.cos(p.rotY);
    const s = Math.sin(p.rotY);
    const hw = p.w / 2;
    for (const [lx, ly, u, v] of [
      [-hw, 0, u0, v0],
      [hw, 0, u1, v0],
      [hw, p.h, u1, v1],
      [-hw, p.h, u0, v1],
    ] as const) {
      pos.push(p.x + lx * c, p.y + ly, p.z - lx * s);
      uv.push(u, v);
    }
    const b = n * 4;
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}
