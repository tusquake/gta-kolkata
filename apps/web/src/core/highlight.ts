import * as THREE from 'three';

interface Saved {
  mat: THREE.MeshStandardMaterial;
  color: THREE.Color;
  intensity: number;
}

/**
 * Highlights the vehicle you can get into: a pulsing warm glow on its paint plus a ground ring
 * under it (cheap, works at every quality level and needs no post-processing).
 */
export class Highlighter {
  readonly ring: THREE.Mesh;
  private target: THREE.Object3D | null = null;
  private saved: Saved[] = [];

  constructor() {
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0xffd23f,
        transparent: true,
        opacity: 0.9,
        toneMapped: false,
        depthWrite: false,
      }),
    );
    this.ring.visible = false;
    this.ring.renderOrder = 5;
  }

  /** Sets the highlighted object (null clears). `halfX`/`halfZ` size the ring around it. */
  set(target: THREE.Object3D | null, halfX = 1, halfZ = 2.2): void {
    if (target === this.target) return;
    this.restore();
    this.target = target;
    this.ring.visible = !!target;
    if (!target) return;
    target.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const m = o.material;
      if (m instanceof THREE.MeshStandardMaterial && m.emissiveIntensity === 0) {
        this.saved.push({ mat: m, color: m.emissive.clone(), intensity: m.emissiveIntensity });
      }
    });
    this.ring.scale.set(halfX + 0.8, 1, halfZ + 0.8);
  }

  update(time: number): void {
    if (!this.target) return;
    const pulse = 0.5 + 0.5 * Math.sin(time * 5);
    for (const s of this.saved) {
      s.mat.emissive.setRGB(1, 0.78, 0.2);
      s.mat.emissiveIntensity = 0.12 + pulse * 0.2;
    }
    this.ring.position.set(this.target.position.x, 0.14, this.target.position.z);
    this.ring.rotation.y = this.target.rotation.y;
    // Follow the vehicle's yaw even when it uses a quaternion.
    const e = new THREE.Euler().setFromQuaternion(this.target.quaternion, 'YXZ');
    this.ring.rotation.y = e.y;
    (this.ring.material as THREE.MeshBasicMaterial).opacity = 0.55 + pulse * 0.4;
  }

  private restore(): void {
    for (const s of this.saved) {
      s.mat.emissive.copy(s.color);
      s.mat.emissiveIntensity = s.intensity;
    }
    this.saved = [];
  }
}
