import * as THREE from 'three';
import { BENGALI_FONT } from '../ui/fonts';
import { ART_SAYINGS, type VehicleStyle } from './vehicleStyle';
import type { VehicleSpec } from './vehicleSpecs';

export type { VehicleStyle, VehicleArt } from './vehicleStyle';

const DECO_NAME = 'vehicle-style';
const BAND_COLORS = [0xe53935, 0xfdd835, 0x43a047, 0x1e88e5];
const MARIGOLD = [0xff9800, 0xffb300];

/** The factory look of a spec as a style. */
export const defaultStyle = (spec: VehicleSpec): VehicleStyle => ({
  color: spec.paint,
  garland: false,
  bell: false,
  art: 'none',
});

const channelsClose = (a: number, b: number): boolean =>
  Math.abs((a >> 16) - (b >> 16)) <= 2 &&
  Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)) <= 2 &&
  Math.abs((a & 255) - (b & 255)) <= 2;

/** Meshes outside the style group. */
function bodyMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  root.traverse((o) => {
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p.name === DECO_NAME) return;
    if ((o as THREE.Mesh).isMesh) out.push(o as THREE.Mesh);
  });
  return out;
}

/** Bounding box of the body meshes in the root's local space. */
function localBox(meshes: THREE.Mesh[], root: THREE.Object3D): THREE.Box3 {
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert();
  const box = new THREE.Box3();
  for (const m of meshes) {
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    const gb = m.geometry.boundingBox;
    if (!gb) continue;
    box.union(gb.clone().applyMatrix4(inv.clone().multiply(m.matrixWorld)));
  }
  if (box.isEmpty()) box.set(new THREE.Vector3(-0.5, 0, -1), new THREE.Vector3(0.5, 1, 1));
  return box;
}

/** Removes (and disposes) a previously applied style group. */
export function clearStyle(root: THREE.Object3D): void {
  const old = root.getObjectByName(DECO_NAME);
  if (!old) return;
  old.removeFromParent();
  old.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    const mat = m.material as THREE.MeshBasicMaterial;
    mat.map?.dispose();
    mat.dispose();
  });
}

/** Canvas board with lettering in the bundled Bengali font; null without a DOM (tests/SSR). */
function boardTexture(main: string, sub?: string): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#1a237e';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#fdd835';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, c.width - 16, c.height - 16);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${sub ? 64 : 80}px ${BENGALI_FONT}`;
  ctx.fillText(main, c.width / 2, sub ? 62 : 80, c.width - 40);
  if (sub) {
    ctx.fillStyle = '#ffd54f';
    ctx.font = `400 42px ${BENGALI_FONT}`;
    ctx.fillText(sub, c.width / 2, 120, c.width - 40);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Applies owner personalisation to a vehicle's root: repaints body-coloured materials, then adds
 * a garland, a bell and painted art. Safe to call again with a new style (the old one is removed).
 * Works on procedural bodies; a loaded GLB gets the decorations but only repaints materials that
 * carry the spec's factory colour.
 */
export function applyStyle(root: THREE.Object3D, spec: VehicleSpec, style: VehicleStyle): void {
  clearStyle(root);
  const meshes = bodyMeshes(root);

  // Repaint: first call recognises materials by colour, later calls by flag.
  const prev = (root.userData['paintHex'] as number | undefined) ?? spec.paint;
  const seen = new Set<THREE.Material>();
  for (const m of meshes) {
    const list = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of list) {
      const std = mat as THREE.MeshStandardMaterial;
      if (seen.has(mat) || !std.color) continue;
      seen.add(mat);
      if (std.userData['isPaint'] === true || channelsClose(std.color.getHex(), prev)) {
        std.userData['isPaint'] = true;
        std.color.setHex(style.color);
      }
    }
  }
  root.userData['paintHex'] = style.color;

  const box = localBox(meshes, root);
  const size = box.getSize(new THREE.Vector3());
  const deco = new THREE.Group();
  deco.name = DECO_NAME;
  const basic = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
  const slim = size.x < 0.8; // two-wheelers and bicycles: no side panels
  const yAt = (f: number) => box.min.y + size.y * f;

  if (style.garland) {
    const n = 15;
    const half = Math.max(0.2, Math.min(size.x * 0.42, 1.0));
    const geo = new THREE.SphereGeometry(0.06, 8, 6);
    const mats = MARIGOLD.map((c) => basic(c));
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * 2 - 1;
      const s = new THREE.Mesh(geo, mats[i % 2]!);
      s.position.set(u * half, yAt(slim ? 0.62 : 0.5) - 0.14 * (1 - u * u), box.max.z + 0.05);
      deco.add(s);
    }
  }

  if (style.bell) {
    const brass = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      metalness: 0.9,
      roughness: 0.3,
    });
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), brass);
    bell.position.set(
      slim ? 0.12 : Math.min(size.x * 0.3, 0.4),
      yAt(slim ? 0.72 : 0.62),
      box.max.z - 0.1,
    );
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.06, 8), brass);
    cap.position.set(bell.position.x, bell.position.y + 0.07, bell.position.z);
    deco.add(bell, cap);
  }

  const art = style.art ?? 'none';
  const sides = slim ? [] : [-1, 1];
  const bands = art === 'stripes' || art === 'maa-er-doa' || art === 'horn-ok-please';
  if (bands) {
    const len = size.z * 0.82;
    BAND_COLORS.slice(0, 3).forEach((c, i) => {
      for (const s of sides) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.07, len), basic(c));
        b.position.set(s * (size.x / 2 + 0.005), yAt(0.3) + i * 0.1, (box.min.z + box.max.z) / 2);
        deco.add(b);
      }
    });
  }
  if (art === 'flowers') {
    const petal = new THREE.SphereGeometry(0.05, 6, 5);
    const centre = new THREE.SphereGeometry(0.035, 6, 5);
    const petalMats = [basic(0xf06292), basic(0xffffff), basic(0xff7043)];
    const centreMat = basic(0xfdd835);
    const count = Math.max(3, Math.floor(size.z / 0.7));
    for (const s of sides) {
      for (let i = 0; i < count; i++) {
        const f = new THREE.Group();
        for (let k = 0; k < 5; k++) {
          const p = new THREE.Mesh(petal, petalMats[i % 3]!);
          const a = (k / 5) * Math.PI * 2;
          p.position.set(0, Math.sin(a) * 0.07, Math.cos(a) * 0.07);
          f.add(p);
        }
        f.add(new THREE.Mesh(centre, centreMat));
        f.position.set(
          s * (size.x / 2 + 0.02),
          yAt(0.38),
          box.min.z + size.z * 0.1 + (i / Math.max(1, count - 1)) * size.z * 0.8,
        );
        deco.add(f);
      }
    }
  }
  const saying = ART_SAYINGS[art];
  if (saying) {
    const w = Math.max(0.4, Math.min(size.x * 0.85, 2.2));
    const tex = boardTexture(saying.main, saying.sub);
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(w, w * 0.3125),
      new THREE.MeshBasicMaterial(tex ? { map: tex } : { color: 0x1a237e }),
    );
    board.rotation.y = Math.PI; // faces backwards
    board.position.set(0, yAt(slim ? 0.55 : 0.55), box.min.z - 0.03);
    deco.add(board);
  }
  root.add(deco);
}
