import * as THREE from 'three';
import { BENGALI_FONT } from '../../ui/fonts';
import type { GlowSet } from './glow';

export interface BoardOptions {
  bg?: string;
  fg?: string;
  /** Self-lit at night (default true). */
  lit?: boolean;
}

/**
 * A painted name board with the Bengali name large and the English name below.
 * Faces +z (rotate the mesh to face another way). Fonts must be loaded first (loadFonts()).
 * `w`/`h` are in metres.
 */
export function makeBoard(
  glow: GlowSet,
  bengali: string,
  english: string,
  w = 10,
  h = 2.4,
  opts: BoardOptions = {},
): THREE.Mesh {
  const px = 512;
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = Math.max(64, Math.round((px * h) / w));
  const g = canvas.getContext('2d')!;
  g.fillStyle = opts.bg ?? '#f4f1e8';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.strokeStyle = opts.fg ?? '#1b1b1b';
  g.lineWidth = 6;
  g.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);
  g.fillStyle = opts.fg ?? '#1b1b1b';
  g.textAlign = 'center';
  const bnSize = Math.round(canvas.height * 0.44);
  g.font = `700 ${bnSize}px ${BENGALI_FONT}`;
  g.fillText(bengali, canvas.width / 2, canvas.height * 0.54, canvas.width - 40);
  g.font = `400 ${Math.round(canvas.height * 0.2)}px ${BENGALI_FONT}`;
  g.fillText(english, canvas.width / 2, canvas.height * 0.86, canvas.width - 40);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, side: THREE.DoubleSide });
  if (opts.lit !== false) glow.track(mat, 0.6, 1.7);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.name = `board:${english}`;
  return mesh;
}
