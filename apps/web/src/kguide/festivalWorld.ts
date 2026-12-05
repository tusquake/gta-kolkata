/**
 * Three.js dressing for the Kolkata Guide events: Puja string lights, the Bisarjan procession
 * (instanced people, a small idol on a carried platform, dhunuchi smoke), the Poila Boishakh fair
 * and light beacons for quest spots. Everything is instanced or a handful of meshes.
 */
import * as THREE from 'three';
import { PANDAL_SITES } from '../world/pandalSites';
import type { Procession } from './bisarjan';
import { PERFORMERS, FAIR_CENTER, FAIR_HALF_WIDTH, stallLayout } from './boishakhFair';
import { PANDAL_DISTRICT } from './pujaWeek';

const BULBS_PER_STRING = 14;
const MAX_BEACONS = 24;
const FIGURE_COUNT = 36;
const SMOKE = 48;

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const sc = new THREE.Vector3();
const pos = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);
const col = new THREE.Color();

function place(
  mesh: THREE.InstancedMesh,
  i: number,
  x: number,
  y: number,
  z: number,
  yaw = 0,
): void {
  pos.set(x, y, z);
  q.setFromAxisAngle(up, yaw);
  sc.set(1, 1, 1);
  m4.compose(pos, q, sc);
  mesh.setMatrixAt(i, m4);
}

function inst(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  count: number,
  colors?: number[],
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  if (colors) {
    for (let i = 0; i < count; i++) mesh.setColorAt(i, col.setHex(colors[i % colors.length]!));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  return mesh;
}

const CLOTHES = [0xf4efe2, 0xc8302b, 0x2a6f97, 0xe2a33c, 0xfaf3e0, 0x5a8f4a, 0xb34a8a, 0xf0e4c8];
const FAIR_COLORS = [0xd8341f, 0xf59e0b, 0x2a9d8f, 0xe8508c, 0x3b82c4];
const SKIN = [0x8a5a3c, 0x9c6a48, 0x74492f];

interface LightString {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  y: number;
}

export class FestivalWorld {
  readonly group = new THREE.Group();
  private readonly bulbs: THREE.InstancedMesh;
  private readonly bulbMat: THREE.MeshBasicMaterial;
  private readonly bulbTotal: number;
  private lights = -1;
  private readonly proc = new THREE.Group();
  private readonly idol = new THREE.Group();
  private readonly people: THREE.InstancedMesh;
  private readonly heads: THREE.InstancedMesh;
  private readonly smoke: THREE.Points;
  private readonly smokeAge = new Float32Array(SMOKE);
  private t = 0;
  private readonly fair = new THREE.Group();
  private readonly performers: THREE.InstancedMesh;
  private readonly performerHeads: THREE.InstancedMesh;
  private readonly beacons: THREE.InstancedMesh;

  constructor() {
    this.group.name = 'kguide-world';
    const strings = pujaStrings();
    this.bulbMat = new THREE.MeshBasicMaterial({ color: 0xffc766, toneMapped: false });
    this.bulbTotal = strings.length * BULBS_PER_STRING;
    this.bulbs = inst(new THREE.SphereGeometry(0.16, 6, 4), this.bulbMat, this.bulbTotal);
    strings.forEach((s, si) => {
      for (let b = 0; b < BULBS_PER_STRING; b++) {
        const t = b / (BULBS_PER_STRING - 1);
        const sag = Math.sin(t * Math.PI) * 0.9;
        // Interleave strings so a lower count thins every string evenly.
        place(
          this.bulbs,
          b * strings.length + si,
          s.x0 + (s.x1 - s.x0) * t,
          s.y - sag,
          s.z0 + (s.z1 - s.z0) * t,
        );
      }
    });
    this.bulbs.visible = false;
    this.group.add(this.bulbs);

    // --- procession ---
    const personGeo = new THREE.CylinderGeometry(0.26, 0.32, 1.15, 6);
    personGeo.translate(0, 0.78, 0);
    this.people = inst(
      personGeo,
      new THREE.MeshLambertMaterial({ color: 0xffffff }),
      FIGURE_COUNT,
      CLOTHES,
    );
    this.heads = inst(
      new THREE.SphereGeometry(0.17, 8, 6),
      new THREE.MeshLambertMaterial({ color: 0xffffff }),
      FIGURE_COUNT,
      SKIN,
    );
    this.buildIdol();
    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SMOKE * 3), 3));
    this.smoke = new THREE.Points(
      smokeGeo,
      new THREE.PointsMaterial({
        color: 0xe6dccb,
        size: 1.6,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        sizeAttenuation: true,
      }),
    );
    this.smoke.frustumCulled = false;
    for (let i = 0; i < SMOKE; i++) this.smokeAge[i] = (i / SMOKE) * 3;
    this.proc.add(this.people, this.heads, this.idol);
    this.proc.visible = false;
    this.smoke.visible = false;
    this.group.add(this.proc, this.smoke);

    // --- fair ---
    const stalls = stallLayout();
    const counterGeo = new THREE.BoxGeometry(2.2, 1, 1.2);
    counterGeo.translate(0, 0.5, 0);
    const counters = inst(
      counterGeo,
      new THREE.MeshLambertMaterial({ color: 0xb98a55 }),
      stalls.length,
    );
    const canopyGeo = new THREE.BoxGeometry(3, 0.14, 2.1);
    canopyGeo.translate(0, 2.45, 0);
    const canopies = inst(
      canopyGeo,
      new THREE.MeshLambertMaterial({ color: 0xffffff }),
      stalls.length,
      stalls.map((s) => FAIR_COLORS[s.color]!),
    );
    const poleGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.4, 5);
    poleGeo.translate(0, 1.2, 0);
    const poles = inst(
      poleGeo,
      new THREE.MeshLambertMaterial({ color: 0x6b4a2b }),
      stalls.length * 2,
    );
    stalls.forEach((s, i) => {
      const back = s.row === 0 ? 0.8 : -0.8;
      place(counters, i, s.x, 0, s.z, s.row === 0 ? Math.PI : 0);
      place(canopies, i, s.x, 0, s.z);
      place(poles, i * 2, s.x - 1.3, 0, s.z + back);
      place(poles, i * 2 + 1, s.x + 1.3, 0, s.z + back);
    });
    const lanterns = inst(
      new THREE.SphereGeometry(0.24, 6, 5),
      new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
      72,
      [0xff4d3d, 0xffb02e, 0xffe066, 0xff7aa8, 0xff8a3d],
    );
    [-9, 0, 9].forEach((dz, si) => {
      for (let b = 0; b < 24; b++) {
        const t = b / 23;
        const x = FAIR_CENTER.x - FAIR_HALF_WIDTH + t * FAIR_HALF_WIDTH * 2;
        place(lanterns, si * 24 + b, x, 3.9 - Math.sin(t * Math.PI * 3) * 0.35, FAIR_CENTER.z + dz);
      }
    });
    const stageGeo = new THREE.CylinderGeometry(2.4, 2.6, 0.35, 12);
    stageGeo.translate(0, 0.17, 0);
    const stages = inst(
      stageGeo,
      new THREE.MeshLambertMaterial({ color: 0xc9892f }),
      PERFORMERS.length,
    );
    const perfGeo = new THREE.CylinderGeometry(0.26, 0.32, 1.15, 6);
    perfGeo.translate(0, 0.78, 0);
    this.performers = inst(
      perfGeo,
      new THREE.MeshLambertMaterial({ color: 0xffffff }),
      PERFORMERS.length * 3,
      [0xe2a33c, 0xc8302b, 0xf4efe2],
    );
    this.performerHeads = inst(
      new THREE.SphereGeometry(0.17, 8, 6),
      new THREE.MeshLambertMaterial({ color: 0xffffff }),
      PERFORMERS.length * 3,
      SKIN,
    );
    PERFORMERS.forEach((p, i) => place(stages, i, p.at.x, 0, p.at.z));
    this.fair.add(
      counters,
      canopies,
      poles,
      lanterns,
      stages,
      this.performers,
      this.performerHeads,
    );
    this.fair.visible = false;
    this.group.add(this.fair);

    // --- beacons ---
    this.beacons = inst(
      new THREE.CylinderGeometry(0.4, 0.4, 16, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
      MAX_BEACONS,
    );
    this.beacons.count = 0;
    this.group.add(this.beacons);
  }

  private buildIdol(): void {
    const mat = (c: number): THREE.MeshLambertMaterial =>
      new THREE.MeshLambertMaterial({ color: c });
    const gold = mat(0xe0a83a);
    const skin = mat(0xd9a066);
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      this.idol.add(mesh);
      return mesh;
    };
    add(new THREE.BoxGeometry(3.2, 0.25, 2.2), mat(0x8b5e34), 0, 0.12, 0);
    add(new THREE.BoxGeometry(2.8, 2.6, 0.1), gold, 0, 1.55, -0.85);
    add(new THREE.TorusGeometry(0.6, 0.07, 6, 16), gold, 0, 2.15, -0.7);
    add(new THREE.ConeGeometry(0.5, 1.3, 8), mat(0xc8302b), 0, 0.9, -0.2);
    add(new THREE.SphereGeometry(0.2, 8, 6), skin, 0, 1.7, -0.2);
    add(new THREE.BoxGeometry(0.6, 0.5, 1), mat(0xc58a3a), -0.9, 0.5, 0.2);
    // Ten arms, five on each side, fanned out.
    for (let i = 0; i < 10; i++) {
      const side = i < 5 ? -1 : 1;
      const k = i % 5;
      const arm = add(
        new THREE.BoxGeometry(0.05, 0.7, 0.05),
        skin,
        side * (0.3 + k * 0.1),
        1.35 + k * 0.08,
        -0.2,
      );
      arm.rotation.z = side * (0.5 + k * 0.28);
    }
  }

  /** 0..1 Puja string lights (bulbs by count and brightness). */
  setPujaLights(level: number): void {
    const l = Math.round(Math.min(1, Math.max(0, level)) * 20) / 20;
    if (l === this.lights) return;
    this.lights = l;
    this.bulbs.visible = l > 0;
    this.bulbs.count = Math.max(0, Math.round(this.bulbTotal * (0.35 + 0.65 * l)));
    this.bulbMat.color.setRGB(1, 0.78, 0.4).multiplyScalar(0.35 + 0.65 * l);
  }

  setFair(open: boolean): void {
    this.fair.visible = open;
  }

  /** Quest beacons (max 24), each a soft light column. */
  setBeacons(list: { x: number; z: number; color: number }[]): void {
    const n = Math.min(MAX_BEACONS, list.length);
    for (let i = 0; i < n; i++) {
      const b = list[i]!;
      place(this.beacons, i, b.x, 8, b.z);
      this.beacons.setColorAt(i, col.setHex(b.color));
    }
    if (this.beacons.instanceColor) this.beacons.instanceColor.needsUpdate = true;
    this.beacons.count = n;
    this.beacons.instanceMatrix.needsUpdate = true;
  }

  /** Per frame: poses the procession and animates smoke and performers. */
  update(dt: number, procession: Procession, fairOpen: boolean): void {
    this.t += dt;
    const show = procession.phase === 'marching' || procession.phase === 'lowering';
    this.proc.visible = show;
    this.smoke.visible = show;
    if (show) this.poseProcession(procession, dt);
    if (!fairOpen) return;
    for (let p = 0; p < PERFORMERS.length; p++) {
      for (let k = 0; k < 3; k++) {
        const i = p * 3 + k;
        const a = (k / 3) * Math.PI * 2 + p;
        const x = PERFORMERS[p]!.at.x + Math.cos(a) * 1.3;
        const z = PERFORMERS[p]!.at.z + Math.sin(a) * 1.3;
        const bob = Math.abs(Math.sin(this.t * 4 + i)) * 0.12 + 0.35;
        place(this.performers, i, x, bob, z, -a);
        place(this.performerHeads, i, x, bob + 1.5, z);
      }
    }
    this.performers.instanceMatrix.needsUpdate = true;
    this.performerHeads.instanceMatrix.needsUpdate = true;
  }

  private poseProcession(p: Procession, dt: number): void {
    const idol = p.idol();
    const h = idol.heading;
    const fx = Math.sin(h);
    const fz = Math.cos(h);
    const rx = Math.cos(h);
    const rz = -Math.sin(h);
    // While lowering, the idol slides out over the river (west, -x) from the end of the route.
    this.idol.position.set(idol.x - idol.float, idol.y, idol.z);
    this.idol.rotation.y = h;
    const calm = p.phase === 'lowering';
    let n = 0;
    const put = (fwd: number, side: number, phase: number, bobAmp = 0.06): void => {
      if (n >= FIGURE_COUNT) return;
      const x = idol.x + fx * fwd + rx * side;
      const z = idol.z + fz * fwd + rz * side;
      const bob = calm ? 0 : Math.abs(Math.sin(this.t * 5 + phase)) * bobAmp;
      place(this.people, n, x, bob, z, h);
      place(this.heads, n, x, bob + 1.5, z);
      n++;
    };
    // Six carriers around the platform (they stay on the bank when it is lowered).
    for (const f of [-0.9, 0.9, 0]) for (const s of [-1.9, 1.9]) put(f, s, n * 0.7, 0.04);
    // Two dhaki in front, then followers in rows behind.
    put(4.5, -0.9, 0.2, 0.1);
    put(4.5, 0.9, 1.4, 0.1);
    for (let row = 0; row < 5; row++)
      for (let k = 0; k < 5; k++)
        put(-3.2 - row * 1.6, (k - 2) * 1.3 + ((row % 2) * 0.4 - 0.2), row * 1.7 + k);
    for (let i = n; i < FIGURE_COUNT; i++) {
      place(this.people, i, 0, -50, 0);
      place(this.heads, i, 0, -50, 0);
    }
    this.people.instanceMatrix.needsUpdate = true;
    this.heads.instanceMatrix.needsUpdate = true;
    // Dhunuchi smoke drifts up from the follower rows.
    const attr = this.smoke.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < SMOKE; i++) {
      this.smokeAge[i] = (this.smokeAge[i]! + dt) % 3;
      const a = this.smokeAge[i]!;
      const lane = ((i * 7) % 5) - 2;
      const back = -3 - ((i * 3) % 6) * 1.5;
      attr.setXYZ(
        i,
        idol.x + fx * back + rx * (lane * 1.3 + Math.sin(a * 2 + i) * 0.6),
        1.5 + a * 1.2,
        idol.z + fz * back + rz * (lane * 1.3 + Math.cos(a * 2 + i) * 0.6),
      );
    }
    attr.needsUpdate = true;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      mesh.geometry?.dispose();
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
  }
}

/** Strings of lights: along each neighbourhood pandal's front, and across the big district. */
function pujaStrings(): LightString[] {
  const out = PANDAL_SITES.map((p) => {
    // Perpendicular to the pandal's facing direction, 10 m in front of the centre.
    const px = -p.nz;
    const pz = p.nx;
    const cx = p.x - p.nx * 10;
    const cz = p.z - p.nz * 10;
    return { x0: cx - px * 10, z0: cz - pz * 10, x1: cx + px * 10, z1: cz + pz * 10, y: 5.6 };
  });
  out.push({
    x0: PANDAL_DISTRICT.x - 38,
    z0: PANDAL_DISTRICT.z - 36,
    x1: PANDAL_DISTRICT.x + 34,
    z1: PANDAL_DISTRICT.z - 36,
    y: 6.4,
  });
  return out;
}
