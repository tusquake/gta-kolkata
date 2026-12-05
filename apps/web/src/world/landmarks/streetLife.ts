import * as THREE from 'three';
import type { BoxDef } from '../../physics/colliders';
import { OPEN_ZONES, inZone } from '../constants';
import { mulberry32 } from '../random';
import type { RoadDef } from '../roadData';
import { densify } from '../roadGeometry';
import { GLOW_GROUP, type GlowSet } from './glow';
import type { SignPlacement } from './signs';

/** Sign atlas indices (see SIGN_LABELS). */
const L = { chai: 0, sweet: 1, phuchka: 2, jhalmuri: 3, book: 4, fish: 5, neon: [6, 7, 8, 9] };
const CANOPY = [0xc62828, 0xd81b60, 0xf9a825, 0x2e7d32, 0x1565c0, 0x0277bd];
const COUNTER = [0x6d4c41, 0xf8bbd0, 0xffe082, 0xa5d6a7, 0x8d6e63, 0x90caf9];

export interface StreetLife {
  group: THREE.Group;
  signs: SignPlacement[];
  boxes: BoxDef[];
  /** Positions of stalls (used for "near-chai-stall" style dialogue triggers). */
  stalls: { x: number; z: number; type: number }[];
}

interface Pt {
  x: number;
  y: number;
  z: number;
  nx: number;
  nz: number;
}

/** Walks a road at ~`step` metre intervals returning points with the left-hand normal. */
function sample(road: RoadDef, step: number): Pt[] {
  const d = densify(road.points, 3);
  const out: Pt[] = [];
  let acc = step; // emit the first point immediately
  for (let i = 1; i < d.length - 1; i++) {
    const a = d[i - 1]!;
    const b = d[i + 1]!;
    acc += Math.hypot(d[i]![0] - a[0], d[i]![2] - a[2]);
    if (acc < step) continue;
    acc = 0;
    const tx = b[0] - a[0];
    const tz = b[2] - a[2];
    const l = Math.hypot(tx, tz) || 1;
    out.push({ x: d[i]![0], y: d[i]![1], z: d[i]![2], nx: -tz / l, nz: tx / l });
  }
  return out;
}

const inAnyZone = (x: number, z: number) => OPEN_ZONES.some((o) => inZone(o, x, z));

function radialTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,214,150,0.9)');
  grad.addColorStop(1, 'rgba(255,214,150,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** Stalls, book stalls, street lamps with light pools, overhead wires and neon boards. */
export function buildStreetLife(glow: GlowSet, roads: RoadDef[]): StreetLife {
  const rng = mulberry32(2024);
  const group = new THREE.Group();
  group.name = 'street-life';
  const signs: SignPlacement[] = [];
  const boxes: BoxDef[] = [];
  const stalls: StreetLife['stalls'] = [];
  const lamps: Pt[] = [];
  const wires: number[] = [];

  for (const road of roads) {
    if (road.kind === 'lane') continue;
    const half = road.width / 2;
    const isCollege = road.id === 'college-street';
    const isPark = road.id === 'park-street';

    // --- stalls / book stalls / neon boards ---
    for (const p of sample(road, isCollege ? 9 : isPark ? 15 : 46)) {
      if (p.y > 0.5 || inAnyZone(p.x, p.z)) continue;
      const sides = isCollege ? [-1, 1] : [rng() < 0.5 ? -1 : 1];
      for (const s of sides) {
        const off = half + 2.2;
        const x = p.x + p.nx * s * off;
        const z = p.z + p.nz * s * off;
        if (inAnyZone(x, z)) continue;
        const fx = -p.nx * s;
        const fz = -p.nz * s;
        const rotY = Math.atan2(fx, fz);
        if (isPark) {
          const lab = L.neon[Math.floor(rng() * L.neon.length)]!;
          signs.push({
            label: lab,
            x: x + fx * 0.2,
            y: 3.2,
            z: z + fz * 0.2,
            rotY,
            w: 4.2,
            h: 1.3,
          });
          continue;
        }
        const nearStrandFish = road.id.startsWith('strand-rd-n') && p.z > -240 && p.z < -150;
        const type = isCollege ? 4 : nearStrandFish ? 5 : Math.floor(rng() * 4);
        stalls.push({ x, z, type });
        signs.push({
          label: type === 4 ? L.book : type,
          x: x + fx * 0.9,
          y: 2.5,
          z: z + fz * 0.9,
          rotY,
          w: 1.9,
          h: 0.6,
        });
        const alongX = Math.abs(fx) < 0.7;
        boxes.push({ x, y: 1.2, z, hx: alongX ? 1.1 : 0.7, hy: 1.2, hz: alongX ? 0.7 : 1.1 });
      }
    }

    // --- lamps (avenues and the bridge), wires between neighbouring poles ---
    if (road.kind === 'street') continue;
    const last: [Pt | null, Pt | null] = [null, null];
    sample(road, 36).forEach((p, i) => {
      if (inAnyZone(p.x, p.z)) return;
      const side = i % 2 === 0 ? 1 : -1;
      const off = road.kind === 'bridge' ? half + 0.9 : half + 0.8;
      const pole: Pt = { ...p, x: p.x + p.nx * side * off, z: p.z + p.nz * side * off };
      lamps.push(pole);
      const k = side === 1 ? 0 : 1;
      const prev = last[k];
      if (prev && Math.hypot(prev.x - pole.x, prev.z - pole.z) < 80) {
        for (const drop of [0, 0.6]) {
          for (let s = 0; s < 8; s++) {
            const t0 = s / 8;
            const t1 = (s + 1) / 8;
            const pt = (t: number): [number, number, number] => [
              prev.x + (pole.x - prev.x) * t,
              prev.y + 6.2 - drop + (pole.y - prev.y) * t - Math.sin(t * Math.PI) * 1.1,
              prev.z + (pole.z - prev.z) * t,
            ];
            wires.push(...pt(t0), ...pt(t1));
          }
        }
      }
      last[k] = pole;
    });
  }

  // Stall meshes (instanced): counter, canopy, plus colourful book stacks.
  const n = stalls.length;
  const counter = new THREE.InstancedMesh(
    new THREE.BoxGeometry(2, 1.1, 1.2),
    new THREE.MeshStandardMaterial({ roughness: 0.9 }),
    n,
  );
  const canopy = new THREE.InstancedMesh(
    new THREE.BoxGeometry(2.5, 0.12, 1.8),
    new THREE.MeshStandardMaterial({ roughness: 0.8 }),
    n,
  );
  const posts = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.1, 2.2, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x4a3b2a }),
    n * 2,
  );
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  stalls.forEach((s, i) => {
    const sg = signs.find(
      (p) => Math.abs(p.x - s.x) < 1.2 && Math.abs(p.z - s.z) < 1.2 && p.y === 2.5,
    );
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), sg?.rotY ?? 0);
    m.compose(new THREE.Vector3(s.x, 0.55, s.z), q, one);
    counter.setMatrixAt(i, m);
    counter.setColorAt(i, new THREE.Color(COUNTER[s.type]!));
    m.compose(new THREE.Vector3(s.x, 2.3, s.z), q, one);
    canopy.setMatrixAt(i, m);
    canopy.setColorAt(i, new THREE.Color(CANOPY[s.type]!));
    for (const [j, dx] of [-1.1, 1.1].entries()) {
      const off = new THREE.Vector3(dx, 0, 0.7).applyQuaternion(q);
      m.compose(new THREE.Vector3(s.x + off.x, 1.1, s.z + off.z), q, one);
      posts.setMatrixAt(i * 2 + j, m);
    }
  });
  for (const mesh of [counter, canopy, posts]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Lamp poles + glowing bulbs + ground light pools.
  const pole = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.18, 6.2, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x2c3036, metalness: 0.6, roughness: 0.5 }),
    lamps.length,
  );
  const bulb = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.38, 8, 6),
    glow.make(0xffd9a0, 0.5, 3, {}, GLOW_GROUP.lamp),
    lamps.length,
  );
  const poolMat = glow.make(
    0xffffff,
    0,
    1,
    {
      map: radialTexture(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    },
    GLOW_GROUP.lamp,
  );
  const pools = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2),
    poolMat,
    lamps.length,
  );
  lamps.forEach((p, i) => {
    m.makeTranslation(p.x, p.y + 3.1, p.z);
    pole.setMatrixAt(i, m);
    m.makeTranslation(p.x, p.y + 6.3, p.z);
    bulb.setMatrixAt(i, m);
    m.makeTranslation(p.x, p.y + 0.14, p.z);
    pools.setMatrixAt(i, m);
  });
  pole.castShadow = true;
  group.add(pole, bulb, pools);

  if (wires.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
    group.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x15171a })));
  }
  return { group, signs, boxes, stalls };
}
