import * as THREE from 'three';
import type { BoxDef } from '../../physics/colliders';

/** Tiny helper for assembling landmarks out of primitives (with optional physics boxes). */
export class Builder {
  readonly group = new THREE.Group();
  readonly boxes: BoxDef[] = [];

  constructor(name: string) {
    this.group.name = name;
  }

  private place<T extends THREE.Mesh>(m: T, x: number, y: number, z: number): T {
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    this.group.add(m);
    return m;
  }

  /** Box centred at (x, y, z). solid = also add a static collider. */
  box(
    mat: THREE.Material,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    solid = false,
  ) {
    if (solid) this.boxes.push({ x, y, z, hx: w / 2, hy: h / 2, hz: d / 2 });
    return this.place(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat), x, y, z);
  }

  cyl(
    mat: THREE.Material,
    rTop: number,
    rBot: number,
    h: number,
    x: number,
    y: number,
    z: number,
    seg = 16,
  ) {
    return this.place(new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat), x, y, z);
  }

  /** Upper hemisphere (dome) sitting on y. */
  dome(mat: THREE.Material, r: number, x: number, y: number, z: number, squash = 1) {
    const m = this.place(
      new THREE.Mesh(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat),
      x,
      y,
      z,
    );
    m.scale.y = squash;
    return m;
  }

  sphere(mat: THREE.Material, r: number, x: number, y: number, z: number) {
    return this.place(new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat), x, y, z);
  }

  cone(mat: THREE.Material, r: number, h: number, x: number, y: number, z: number, seg = 4) {
    return this.place(new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat), x, y, z);
  }
}

export const std = (color: number, roughness = 0.85, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });
