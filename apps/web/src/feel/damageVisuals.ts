import * as THREE from 'three';
import { lookOf, seeded, type DamageTier } from './damageTiers';

interface Saved {
  mesh: THREE.Mesh;
  px: number;
  py: number;
  pz: number;
  rx: number;
  ry: number;
  rz: number;
  material: THREE.Material | THREE.Material[];
  /** Clones we created (disposed on repair). */
  clones: THREE.Material[];
}

interface State {
  tier: DamageTier;
  saved: Saved[];
}

const tmp = new THREE.Vector3();

/**
 * Applies damage tiers to a vehicle body: dulls the paint (on cloned materials, so shared
 * materials are never touched) and knocks parts out of place deterministically. Repair puts
 * everything back exactly. Only runs when a tier changes, never per frame.
 */
export class DamageVisuals {
  private readonly states = new WeakMap<THREE.Object3D, State>();

  tierOf(body: THREE.Object3D): DamageTier {
    return this.states.get(body)?.tier ?? 'clean';
  }

  apply(root: THREE.Object3D, body: THREE.Object3D, tier: DamageTier, bodyLength: number): void {
    const prev = this.states.get(body);
    if ((prev?.tier ?? 'clean') === tier) return;
    if (prev) this.restore(prev);
    if (tier === 'clean') {
      this.states.delete(body);
      return;
    }
    const look = lookOf(tier);
    const saved: Saved[] = [];
    root.updateWorldMatrix(true, true);
    let i = 0;
    body.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || saved.length >= 80) return;
      const s: Saved = {
        mesh,
        px: mesh.position.x,
        py: mesh.position.y,
        pz: mesh.position.z,
        rx: mesh.rotation.x,
        ry: mesh.rotation.y,
        rz: mesh.rotation.z,
        material: mesh.material,
        clones: [],
      };
      saved.push(s);
      const idx = i++;
      // Paint: darker, on our own copy of each material.
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const copies = mats.map((m) => {
        const c = m.clone();
        const col = (c as THREE.MeshStandardMaterial).color;
        if (col) col.multiplyScalar(look.paint);
        s.clones.push(c);
        return c;
      });
      mesh.material = Array.isArray(mesh.material) ? copies : copies[0]!;
      // Parts knocked about.
      mesh.position.x += seeded(idx * 5 + 1) * look.jitter;
      mesh.position.y += seeded(idx * 5 + 2) * look.jitter;
      mesh.position.z += seeded(idx * 5 + 3) * look.jitter;
      mesh.rotation.z += seeded(idx * 5 + 4) * look.tilt;
      mesh.rotation.x += seeded(idx * 5 + 5) * look.tilt;
      // Bonnet parts of a heavy wreck buckle upwards at the front.
      if (look.hood > 0) {
        tmp.setFromMatrixPosition(mesh.matrixWorld);
        root.worldToLocal(tmp);
        if (tmp.z > bodyLength * 0.18 && tmp.y > -0.1) mesh.rotation.x -= look.hood;
      }
    });
    this.states.set(body, { tier, saved });
  }

  private restore(s: State): void {
    for (const e of s.saved) {
      e.mesh.position.set(e.px, e.py, e.pz);
      e.mesh.rotation.set(e.rx, e.ry, e.rz);
      e.mesh.material = e.material;
      for (const c of e.clones) c.dispose();
    }
  }
}
