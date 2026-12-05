import * as THREE from 'three';

/** Material whose brightness follows the time of day (lamps, neon, windows). */
interface GlowEntry {
  mat: THREE.MeshBasicMaterial;
  base: THREE.Color;
  day: number;
  night: number;
  /** Index into GlowSet.scales (0 = none). */
  group: number;
}

/** Groups whose brightness can be scaled at runtime (power cuts, shop hours). */
export const GLOW_GROUP = { none: 0, lamp: 1, sign: 2 } as const;

/** Tracks self-lit materials so they glow at night (and feed the bloom pass). */
export class GlowSet {
  private readonly entries: GlowEntry[] = [];
  private readonly scales = [1, 1, 1];

  /** Self-lit material. day/night are brightness multipliers (>1 blooms). */
  make(
    color: number,
    day: number,
    night: number,
    extra: THREE.MeshBasicMaterialParameters = {},
    group = 0,
  ) {
    const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false, ...extra });
    this.entries.push({ mat, base: new THREE.Color(color), day, night, group });
    return mat;
  }

  /** Registers an existing basic material (e.g. a textured sign atlas). */
  track(mat: THREE.MeshBasicMaterial, day: number, night: number, group = 0): void {
    this.entries.push({ mat, base: mat.color.clone(), day, night, group });
  }

  /** Scales a group's brightness (1 = normal, 0 = dark). */
  setGroupScale(group: number, scale: number): void {
    this.scales[group] = scale;
  }

  update(night: number, shimmer = 1): void {
    for (const e of this.entries) {
      const k =
        (e.day + (e.night - e.day) * night) * shimmer * (e.group ? this.scales[e.group]! : 1);
      e.mat.color.copy(e.base).multiplyScalar(k);
    }
  }
}
