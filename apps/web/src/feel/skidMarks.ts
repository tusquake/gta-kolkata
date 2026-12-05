import * as THREE from 'three';
import { Puffs, SKID_CAPACITY, SkidBuffer, skidAlpha } from './skid';

/**
 * Draws the SkidBuffer as one dynamic quad-strip mesh (at most SKID_CAPACITY segments, one draw
 * call) and the Puffs as a fixed pool of sprites. Nothing is allocated after construction.
 */
export class SkidRenderer {
  readonly group = new THREE.Group();
  readonly buffer = new SkidBuffer(SKID_CAPACITY);
  readonly puffs = new Puffs(40);
  private readonly pos: THREE.BufferAttribute;
  private readonly col: THREE.BufferAttribute;
  private readonly geo = new THREE.BufferGeometry();
  private readonly sprites: THREE.Sprite[] = [];
  private builtVersion = -1;
  private sinceBuild = 0;
  private readonly texture: THREE.CanvasTexture;

  constructor() {
    const n = SKID_CAPACITY;
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 4 * 3), 3);
    this.col = new THREE.BufferAttribute(new Float32Array(n * 4 * 4), 4);
    this.pos.setUsage(THREE.DynamicDrawUsage);
    this.col.setUsage(THREE.DynamicDrawUsage);
    const idx = new Uint16Array(n * 6);
    for (let i = 0; i < n; i++) {
      const v = i * 4;
      idx.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], i * 6);
    }
    this.geo.setAttribute('position', this.pos);
    this.geo.setAttribute('color', this.col);
    this.geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const mesh = new THREE.Mesh(
      this.geo,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -6,
        polygonOffsetUnits: -6,
      }),
    );
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    mesh.name = 'skid-marks';
    this.group.add(mesh);

    this.texture = softCircle();
    for (let i = 0; i < this.puffs.capacity; i++) {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.texture,
          transparent: true,
          depthWrite: false,
          opacity: 0,
        }),
      );
      s.visible = false;
      this.sprites.push(s);
      this.group.add(s);
    }
  }

  /** Rebuild the strip when segments were added, and at ~4 Hz while marks fade. */
  update(dt: number, now: number, wet: number): void {
    this.puffs.update(dt);
    const p = this.puffs;
    for (let i = 0; i < p.capacity; i++) {
      const s = this.sprites[i]!;
      if (!p.alive(i)) {
        s.visible = false;
        continue;
      }
      const k = p.progress(i);
      s.visible = true;
      s.position.set(p.x[i]!, p.y[i]!, p.z[i]!);
      const size = p.size[i]! * (1 + k * 1.9);
      s.scale.set(size, size, 1);
      const m = s.material;
      m.opacity = (1 - k) * (0.18 + 0.32 * (1 - k)) * (0.75 + p.shade[i]! * 0.25);
      const c = 0.92 - p.shade[i]! * 0.7;
      m.color.setRGB(c, c, c);
    }

    this.sinceBuild += dt;
    const b = this.buffer;
    if (b.count === 0 && this.builtVersion === b.version) return;
    if (b.version === this.builtVersion && this.sinceBuild < 0.25) return;
    this.sinceBuild = 0;
    this.builtVersion = b.version;
    const pos = this.pos.array as Float32Array;
    const col = this.col.array as Float32Array;
    pos.fill(0);
    col.fill(0);
    for (let n = 0; n < b.count; n++) {
      const s = b.slot(n);
      const a = skidAlpha(b.strength[s]!, now - b.birth[s]!, wet);
      if (a <= 0.004) continue;
      const dx = b.bx[s]! - b.ax[s]!;
      const dz = b.bz[s]! - b.az[s]!;
      const len = Math.hypot(dx, dz) || 1;
      const hw = b.width[s]! / 2;
      const px = (-dz / len) * hw;
      const pz = (dx / len) * hw;
      const y = b.y[s]!;
      const o = n * 12;
      pos[o] = b.ax[s]! - px;
      pos[o + 1] = y;
      pos[o + 2] = b.az[s]! - pz;
      pos[o + 3] = b.ax[s]! + px;
      pos[o + 4] = y;
      pos[o + 5] = b.az[s]! + pz;
      pos[o + 6] = b.bx[s]! - px;
      pos[o + 7] = y;
      pos[o + 8] = b.bz[s]! - pz;
      pos[o + 9] = b.bx[s]! + px;
      pos[o + 10] = y;
      pos[o + 11] = b.bz[s]! + pz;
      for (let v = 0; v < 4; v++) {
        const c = n * 16 + v * 4;
        col[c] = 0.03;
        col[c + 1] = 0.03;
        col[c + 2] = 0.04;
        col[c + 3] = a;
      }
    }
    this.pos.needsUpdate = true;
    this.col.needsUpdate = true;
  }

  dispose(): void {
    this.geo.dispose();
    this.texture.dispose();
    for (const s of this.sprites) s.material.dispose();
  }
}

function softCircle(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  if (g) {
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(c);
}
