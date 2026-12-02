import * as THREE from 'three';
import type { BoxDef } from '../../physics/colliders';
import { OPEN_ZONES, SITES, inZone } from '../constants';
import { mulberry32 } from '../random';
import type { RoadDef } from '../roadData';
import { densify } from '../roadGeometry';

export interface Tree {
  x: number;
  z: number;
  scale: number;
  banyan: boolean;
}

const GREENS = [0x3e6b2e, 0x58853a, 0x2f5a2c, 0x6b8f3e].map((c) => new THREE.Color(c));
const BANYAN_GREENS = [0x2f5a2c, 0x3a6b2e, 0x2a4f28].map((c) => new THREE.Color(c));

/**
 * Deterministic tree placement: rain trees along the avenues, over the Maidan and the river
 * promenade, plus banyans (every few avenue trees, around the Maidan and at crossroads shrines).
 */
export function computeTrees(roads: RoadDef[], avoid: { x: number; z: number }[]): Tree[] {
  const rng = mulberry32(31337);
  const trees: Tree[] = [];
  const clear = (x: number, z: number) =>
    !avoid.some((a) => Math.hypot(a.x - x, a.z - z) < 4.5) &&
    !OPEN_ZONES.some((o) => o.clearRoads && inZone(o, x, z));

  // Along avenues, alternating sides, every ~24 m.
  let n = 0;
  for (const road of roads) {
    if (road.kind !== 'avenue' || road.id.includes('bridge')) continue;
    const d = densify(road.points, 4);
    let acc = rng() * 24;
    d.forEach((p, i) => {
      const prev = d[Math.max(i - 1, 0)]!;
      const next = d[Math.min(i + 1, d.length - 1)]!;
      acc += Math.hypot(p[0] - prev[0], p[2] - prev[2]);
      if (acc < 24 || p[1] > 0.3) return;
      acc = 0;
      const tx = next[0] - prev[0];
      const tz = next[2] - prev[2];
      const l = Math.hypot(tx, tz) || 1;
      const side = i % 2 ? 1 : -1;
      const off = road.width / 2 + 1.7;
      const x = p[0] + (-tz / l) * side * off;
      const z = p[2] + (tx / l) * side * off;
      if (clear(x, z)) {
        n++;
        const banyan = n % 6 === 0;
        trees.push({ x, z, scale: banyan ? 1.15 + rng() * 0.3 : 0.85 + rng() * 0.5, banyan });
      }
    });
  }

  // The Maidan: big, open and shady, leaving Victoria and her pool clear.
  const v = SITES.victoria;
  for (let i = 0; i < 90; i++) {
    const x = 153 + rng() * 114;
    const z = 43 + rng() * 114;
    const nearHall = Math.abs(x - v.x) < 38 && z > v.z - 28 && z < v.z + 62;
    if (!nearHall && clear(x, z))
      trees.push({ x, z, scale: 1 + rng() * 0.7, banyan: i % 11 === 0 });
  }
  // Riverside promenade (east and west banks), away from the bridge and Princep Ghat.
  for (let z = -420; z < 420; z += 15 + rng() * 6) {
    if (Math.abs(z) < 16 || (z > -105 && z < -35)) continue;
    for (const side of [-1, 1]) {
      if (rng() < 0.7)
        trees.push({ x: side * (45 + rng() * 2), z, scale: 0.8 + rng() * 0.5, banyan: false });
    }
  }
  return trees;
}

/**
 * Trees: instanced trunks and canopies (meshes named `tree-canopy` so the season can tint them),
 * banyans with hanging prop roots (instanced), and small roadside tree-base shrines.
 */
export function buildTrees(
  roads: RoadDef[],
  avoid: { x: number; z: number }[],
): { group: THREE.Group; boxes: BoxDef[]; count: number; trees: Tree[] } {
  const rng = mulberry32(31337 + 1);
  const trees = computeTrees(roads, avoid);
  const normal = trees.filter((t) => !t.banyan);
  const banyans = trees.filter((t) => t.banyan);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const boxes: BoxDef[] = [];
  const group = new THREE.Group();
  group.name = 'trees';

  // --- ordinary trees ---
  const n = normal.length;
  const trunk = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.22, 0.34, 4.6, 7).translate(0, 2.3, 0),
    new THREE.MeshStandardMaterial({ color: 0x4b3a2a, roughness: 1 }),
    n,
  );
  const canopy = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true }),
    n * 2,
  );
  canopy.name = 'tree-canopy';
  normal.forEach((t, i) => {
    m.compose(new THREE.Vector3(t.x, 0, t.z), q, new THREE.Vector3(t.scale, t.scale, t.scale));
    trunk.setMatrixAt(i, m);
    const g = GREENS[Math.floor(rng() * GREENS.length)]!;
    for (let k = 0; k < 2; k++) {
      const r = (3 + rng() * 0.8) * t.scale * (k ? 0.75 : 1);
      m.compose(
        new THREE.Vector3(
          t.x + (k ? 1.4 : -0.4) * t.scale,
          (5.2 + k * 1.4) * t.scale,
          t.z + (k ? -1 : 0.5) * t.scale,
        ),
        q,
        new THREE.Vector3(r, r * 0.8, r),
      );
      canopy.setMatrixAt(i * 2 + k, m);
      canopy.setColorAt(i * 2 + k, g);
    }
    boxes.push({ x: t.x, y: 2.3, z: t.z, hx: 0.3, hy: 2.3, hz: 0.3 });
  });

  // --- banyans: broad trunk, wide dark canopy and a curtain of hanging prop roots ---
  const bn = banyans.length;
  const ROOTS = 16;
  const bTrunk = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.7, 1.2, 5.5, 9).translate(0, 2.75, 0),
    new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 1 }),
    bn,
  );
  const bCanopy = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true }),
    bn * 4,
  );
  bCanopy.name = 'tree-canopy';
  const roots = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.03, 0.07, 1, 4).translate(0, -0.5, 0),
    new THREE.MeshStandardMaterial({ color: 0x4f4032, roughness: 1 }),
    bn * ROOTS,
  );
  banyans.forEach((t, i) => {
    const s = t.scale * 1.15;
    m.compose(new THREE.Vector3(t.x, 0, t.z), q, new THREE.Vector3(s, s, s));
    bTrunk.setMatrixAt(i, m);
    const g = BANYAN_GREENS[Math.floor(rng() * BANYAN_GREENS.length)]!;
    const blobs: [number, number, number, number][] = [
      [0, 7.2, 0, 5.2],
      [3.6, 6.6, 1.2, 3.9],
      [-3.4, 6.5, -1.6, 4.1],
      [0.8, 8.6, -2.6, 3.4],
    ];
    blobs.forEach(([bx, by, bz, br], k) => {
      m.compose(
        new THREE.Vector3(t.x + bx * s, by * s, t.z + bz * s),
        q,
        new THREE.Vector3(br * s, br * s * 0.62, br * s),
      );
      bCanopy.setMatrixAt(i * 4 + k, m);
      bCanopy.setColorAt(i * 4 + k, g);
    });
    // Prop roots hanging from the canopy edge; some reach the ground, some end in mid-air.
    for (let k = 0; k < ROOTS; k++) {
      const a = (k / ROOTS) * Math.PI * 2 + rng() * 0.3;
      const rr = (2.2 + rng() * 3.6) * s;
      const topY = (5.6 + rng() * 1.2) * s;
      const len = rng() < 0.55 ? topY : topY * (0.35 + rng() * 0.45);
      const thick = rng() < 0.2 ? 3 : 1;
      m.compose(
        new THREE.Vector3(t.x + Math.cos(a) * rr, topY, t.z + Math.sin(a) * rr),
        q,
        new THREE.Vector3(thick, len, thick),
      );
      roots.setMatrixAt(i * ROOTS + k, m);
    }
    boxes.push({ x: t.x, y: 2.75, z: t.z, hx: 1.0 * s, hy: 2.75, hz: 1.0 * s });
  });

  // --- tree-base shrines under a few banyans (whitewashed platform, vermilion stone, garland) ---
  const shrineTrees = banyans.filter((_, i) => i % 2 === 0);
  const ns = shrineTrees.length;
  const platform = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(1.7, 1.8, 0.45, 12).translate(0, 0.22, 0),
    new THREE.MeshStandardMaterial({ color: 0xe9e2d0, roughness: 0.95 }),
    ns,
  );
  const stones = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.12, 0.2, 0.55, 7).translate(0, 0.72, 0),
    new THREE.MeshStandardMaterial({ color: 0xc8452a, roughness: 0.9 }),
    ns * 3,
  );
  const garlands = new THREE.InstancedMesh(
    new THREE.TorusGeometry(0.17, 0.045, 5, 10).rotateX(Math.PI / 2).translate(0, 0.86, 0),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.8 }),
    ns * 3,
  );
  const diyas = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.06, 6, 4).translate(0, 0.5, 0),
    new THREE.MeshBasicMaterial({ color: 0xffb347, toneMapped: false }),
    ns * 3,
  );
  shrineTrees.forEach((t, i) => {
    const s = t.scale * 1.15;
    const px = t.x + 1.7 * s;
    const pz = t.z + 0.4 * s;
    m.compose(new THREE.Vector3(px, 0, pz), q, new THREE.Vector3(1, 1, 1));
    platform.setMatrixAt(i, m);
    for (let k = 0; k < 3; k++) {
      const ox = Math.cos(k * 2.1) * 0.55;
      const oz = Math.sin(k * 2.1) * 0.55;
      const sc = 0.8 + k * 0.15;
      m.compose(new THREE.Vector3(px + ox, 0.2, pz + oz), q, new THREE.Vector3(sc, sc, sc));
      stones.setMatrixAt(i * 3 + k, m);
      garlands.setMatrixAt(i * 3 + k, m);
      m.compose(new THREE.Vector3(px + ox * 1.6, 0, pz + oz * 1.6), q, new THREE.Vector3(1, 1, 1));
      diyas.setMatrixAt(i * 3 + k, m);
    }
  });

  for (const mesh of [trunk, canopy, bTrunk, bCanopy, roots, platform, stones, garlands]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  group.add(trunk, canopy, bTrunk, bCanopy, roots, platform, stones, garlands, diyas);
  return { group, boxes, count: trees.length, trees };
}
