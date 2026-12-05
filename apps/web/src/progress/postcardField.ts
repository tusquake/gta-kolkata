import * as THREE from 'three';
import { POSTCARD_POSITIONS } from './postcardData';

function cardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 88;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#fff3c4';
    g.fillRect(0, 0, 128, 88);
    g.strokeStyle = '#c8452d';
    g.lineWidth = 5;
    g.strokeRect(3, 3, 122, 82);
    g.fillStyle = '#c8452d';
    g.fillRect(92, 12, 24, 28);
    g.fillStyle = '#fff3c4';
    g.fillRect(96, 16, 16, 20);
    g.fillStyle = '#6a4a1c';
    for (let i = 0; i < 4; i++) g.fillRect(14, 28 + i * 12, 60, 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  if (g) {
    const r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,214,102,0.95)');
    r.addColorStop(1, 'rgba(255,214,102,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(c);
}

/** The floating glowing postcards: two instanced meshes (card + ground glow), 50 draw-cheap quads. */
export class PostcardField {
  readonly group = new THREE.Group();
  private readonly cards: THREE.InstancedMesh;
  private readonly glows: THREE.InstancedMesh;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly taken = new Set<number>();

  constructor(private readonly positions = POSTCARD_POSITIONS) {
    const n = positions.length;
    const cardMat = new THREE.MeshBasicMaterial({
      map: cardTexture(),
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.cards = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.9, 0.62), cardMat, n);
    const glowMat = new THREE.MeshBasicMaterial({
      map: glowTexture(),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const glowGeo = new THREE.PlaneGeometry(2.6, 2.6);
    glowGeo.rotateX(-Math.PI / 2);
    this.glows = new THREE.InstancedMesh(glowGeo, glowMat, n);
    for (const mesh of [this.cards, this.glows]) {
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(mesh);
    }
    this.cards.name = 'postcards';
    this.update(0);
  }

  /** Marks a postcard collected (it disappears). */
  take(i: number): void {
    this.taken.add(i);
  }

  setTaken(indices: Iterable<number>): void {
    this.taken.clear();
    for (const i of indices) this.taken.add(i);
  }

  /** Bobbing and spinning; `t` is seconds. */
  update(t: number): void {
    for (let i = 0; i < this.positions.length; i++) {
      const [x, z] = this.positions[i]!;
      const gone = this.taken.has(i);
      const bob = 1.15 + Math.sin(t * 2 + i) * 0.12;
      this.p.set(x, bob, z);
      this.e.set(0.15, t * 1.4 + i, 0);
      this.q.setFromEuler(this.e);
      this.s.setScalar(gone ? 0 : 1);
      this.cards.setMatrixAt(i, this.m.compose(this.p, this.q, this.s));
      const pulse = 0.85 + 0.15 * Math.sin(t * 3 + i * 2);
      this.p.set(x, 0.06, z);
      this.q.identity();
      this.s.setScalar(gone ? 0 : pulse);
      this.glows.setMatrixAt(i, this.m.compose(this.p, this.q, this.s));
    }
    this.cards.instanceMatrix.needsUpdate = true;
    this.glows.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    for (const mesh of [this.cards, this.glows]) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
  }
}
