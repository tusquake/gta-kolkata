import * as THREE from 'three';
import { SITES } from './constants';
import { mulberry32 } from './random';
import type { Tree } from './landmarks/trees';

/** Park Street lights span (x 58..440 at z = 190), used for the winter fairy lights. */
const PARK = { z: 190, x0: 62, x1: 438, half: 8.3 };
const SHIULI = [0xffffff, 0xfff4e0, 0xffffff, 0xffb347];
const BLOSSOM = [0xd8341f, 0xf59e0b, 0xe8508c, 0xf7d33a, 0xc2185b];

/**
 * Seasonal flora and lights: kash grass plumes and shiuli blossoms (shorot), spring blossoms
 * (boshonto) and Christmas / fairy lights along Park Street (sheet). Each part is instanced and
 * scaled by the season's amount, so a season change grows/fades them smoothly.
 */
export class SeasonalDecor {
  readonly group = new THREE.Group();
  private readonly kash: THREE.InstancedMesh;
  private readonly kashStem: THREE.InstancedMesh;
  private readonly petals: THREE.InstancedMesh;
  private readonly bulbs: THREE.InstancedMesh;
  private readonly bulbMat: THREE.MeshBasicMaterial;
  private readonly strings: THREE.LineSegments;
  private readonly poles: THREE.InstancedMesh;
  private petalPalette = '';
  private readonly petalCount: number;

  /** `density` (0.3..1) scales the instance counts (quality presets). */
  constructor(trees: Tree[], density = 1) {
    this.group.name = 'seasonal-decor';
    const rng = mulberry32(555);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();

    // --- kash: white plumes on the river banks and around the Maidan ---
    const spots: [number, number][] = [];
    for (let z = -420; z < 420; z += 7 + rng() * 9) {
      if (Math.abs(z) < 18 || (z > -105 && z < -35)) continue;
      for (const side of [-1, 1]) if (rng() < 0.75) spots.push([side * (41.2 + rng() * 2.6), z]);
    }
    for (let i = 0; i < 40; i++) {
      // Patches around the Maidan's rim.
      const edge = Math.floor(rng() * 4);
      const t = rng();
      const x = edge < 2 ? 152 + t * 118 : edge === 2 ? 152 : 270;
      const z = edge === 0 ? 42 : edge === 1 ? 158 : 42 + t * 116;
      if (Math.abs(x - SITES.victoria.x) < 40 && z > SITES.victoria.z - 30) continue;
      spots.push([x + (rng() - 0.5) * 4, z + (rng() - 0.5) * 3]);
    }
    const stems = Math.max(2, Math.round(8 * density));
    this.kash = new THREE.InstancedMesh(
      new THREE.ConeGeometry(0.16, 1, 5).translate(0, 0.5, 0),
      new THREE.MeshStandardMaterial({ color: 0xf4f1e6, roughness: 1 }),
      spots.length * stems,
    );
    this.kashStem = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.012, 0.02, 1, 3).translate(0, 0.5, 0),
      new THREE.MeshStandardMaterial({ color: 0x8aa05a, roughness: 1 }),
      spots.length * stems,
    );
    spots.forEach(([x, z], i) => {
      for (let k = 0; k < stems; k++) {
        const h = 1.4 + rng() * 1.1;
        const r = rng() * 1.1;
        const a = rng() * Math.PI * 2;
        e.set((rng() - 0.5) * 0.35, rng() * 6, (rng() - 0.5) * 0.35);
        q.setFromEuler(e);
        const px = x + Math.cos(a) * r;
        const pz = z + Math.sin(a) * r;
        m.compose(new THREE.Vector3(px, 0, pz), q, new THREE.Vector3(1, h * 0.62, 1));
        this.kashStem.setMatrixAt(i * stems + k, m);
        m.compose(new THREE.Vector3(px, h * 0.55, pz), q, new THREE.Vector3(1, h * 0.45, 1));
        this.kash.setMatrixAt(i * stems + k, m);
      }
    });
    this.group.add(this.kash, this.kashStem);

    // --- fallen shiuli / spring blossoms under the trees ---
    const per = Math.max(2, Math.round(8 * density));
    this.petalCount = trees.length * per;
    this.petals = new THREE.InstancedMesh(
      new THREE.CircleGeometry(0.09, 5).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }),
      Math.max(1, this.petalCount),
    );
    const up = new THREE.Vector3(0, 1, 0);
    trees.forEach((t, i) => {
      for (let k = 0; k < per; k++) {
        const a = rng() * Math.PI * 2;
        const r = (0.8 + Math.sqrt(rng()) * 3.2) * t.scale;
        m.compose(
          new THREE.Vector3(t.x + Math.cos(a) * r, 0.045 + rng() * 0.02, t.z + Math.sin(a) * r),
          q.setFromAxisAngle(up, rng() * 6),
          new THREE.Vector3(1, 1, 1).multiplyScalar(0.7 + rng() * 0.9),
        );
        this.petals.setMatrixAt(i * per + k, m);
      }
    });
    this.group.add(this.petals);
    this.applyPalette('shiuli');

    // --- winter fairy lights over Park Street ---
    const strandPts: number[] = [];
    const bulbPos: [number, number, number][] = [];
    const sag = (a: THREE.Vector3, b: THREE.Vector3, drop: number, n: number) => {
      const at = (t: number) => {
        const p = new THREE.Vector3().lerpVectors(a, b, t);
        p.y -= Math.sin(t * Math.PI) * drop;
        return p;
      };
      for (let i = 0; i <= n; i++) {
        const p = at(i / n);
        bulbPos.push([p.x, p.y, p.z]);
        if (i < n) {
          const p2 = at((i + 1) / n);
          strandPts.push(p.x, p.y, p.z, p2.x, p2.y, p2.z);
        }
      }
    };
    const poleAt: [number, number][] = [];
    for (let x = PARK.x0; x <= PARK.x1; x += 13) {
      for (const s of [-1, 1]) poleAt.push([x, PARK.z + s * PARK.half]);
      sag(
        new THREE.Vector3(x, 6.5, PARK.z - PARK.half),
        new THREE.Vector3(x, 6.5, PARK.z + PARK.half),
        1.0,
        Math.max(6, Math.round(14 * density)),
      );
      if (x + 13 <= PARK.x1)
        for (const s of [-1, 1])
          sag(
            new THREE.Vector3(x, 5.8, PARK.z + s * PARK.half),
            new THREE.Vector3(x + 13, 5.8, PARK.z + s * PARK.half),
            0.7,
            Math.max(4, Math.round(9 * density)),
          );
    }
    this.poles = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.05, 0.07, 6.8, 5).translate(0, 3.4, 0),
      new THREE.MeshStandardMaterial({ color: 0x4a3b2a, roughness: 1 }),
      poleAt.length,
    );
    poleAt.forEach(([x, z], i) => {
      m.makeTranslation(x, 0, z);
      this.poles.setMatrixAt(i, m);
    });
    this.bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.bulbs = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.07, 5, 4),
      this.bulbMat,
      bulbPos.length,
    );
    const palette = [0xffd27a, 0xff6b6b, 0x7ad7ff, 0xa6ff8a, 0xffd27a, 0xffffff].map(
      (c) => new THREE.Color(c),
    );
    bulbPos.forEach(([x, y, z], i) => {
      m.makeTranslation(x, y, z);
      this.bulbs.setMatrixAt(i, m);
      this.bulbs.setColorAt(i, palette[i % palette.length]!);
    });
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(strandPts, 3));
    this.strings = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: 0x1a1d20 }));
    this.group.add(this.poles, this.bulbs, this.strings);
    this.update(0, 0, 0, 0, 0);
  }

  private applyPalette(kind: 'shiuli' | 'blossom'): void {
    if (this.petalPalette === kind) return;
    this.petalPalette = kind;
    const pal = (kind === 'shiuli' ? SHIULI : BLOSSOM).map((c) => new THREE.Color(c));
    const rng = mulberry32(99);
    for (let i = 0; i < this.petalCount; i++)
      this.petals.setColorAt(i, pal[Math.floor(rng() * pal.length)]!);
    if (this.petals.instanceColor) this.petals.instanceColor.needsUpdate = true;
  }

  /** `kash`, `shiuli`, `blossom`, `fairy` are 0..1 season amounts; `night` is the darkness. */
  update(kash: number, shiuli: number, blossom: number, fairy: number, night: number): void {
    this.kash.visible = this.kashStem.visible = kash > 0.02;
    this.kash.scale.y = this.kashStem.scale.y = 0.3 + 0.7 * kash;
    const petal = Math.max(shiuli, blossom);
    this.applyPalette(shiuli >= blossom ? 'shiuli' : 'blossom');
    this.petals.visible = petal > 0.02;
    const on = fairy > 0.02;
    this.bulbs.visible = this.strings.visible = this.poles.visible = on;
    // Faintly visible by day, glowing at night.
    this.bulbMat.color.setScalar((0.25 + night * 2.2) * fairy);
  }
}
