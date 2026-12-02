import * as THREE from 'three';

/** Material whose brightness follows the time of day (lamps, neon, windows). */
interface GlowEntry {
  mat: THREE.MeshBasicMaterial;
  base: THREE.Color;
  day: number;
  night: number;
}

/** Tracks self-lit materials so they glow at night (and feed the bloom pass). */
export class GlowSet {
  private readonly entries: GlowEntry[] = [];

  /** Self-lit material. day/night are brightness multipliers (>1 blooms). */
  make(color: number, day: number, night: number, extra: THREE.MeshBasicMaterialParameters = {}) {
    const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false, ...extra });
    this.entries.push({ mat, base: new THREE.Color(color), day, night });
    return mat;
  }

  /** Registers an existing basic material (e.g. a textured sign atlas). */
  track(mat: THREE.MeshBasicMaterial, day: number, night: number): void {
    this.entries.push({ mat, base: mat.color.clone(), day, night });
  }

  update(night: number, shimmer = 1): void {
    for (const e of this.entries) {
      const k = (e.day + (e.night - e.day) * night) * shimmer;
      e.mat.color.copy(e.base).multiplyScalar(k);
    }
  }
}
