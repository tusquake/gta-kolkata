import * as THREE from 'three';

/** Standard material helper shared by the procedural vehicle models. */
export const mat = (color: number, roughness = 0.6, metalness = 0.1, emissive = 0) =>
  new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity: emissive ? 0.6 : 0,
  });

export type BoxAdder = (
  m: THREE.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
) => THREE.Mesh;

/** Adds boxes positioned by height above the road (y), centred on x/z. */
export function adder(group: THREE.Object3D, g: number): BoxAdder {
  return (m, w, h, d, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, g + y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
}

/** Adds a cylinder along a given axis ('x' | 'y' | 'z'), positioned like `adder`. */
export function addCylinder(
  group: THREE.Object3D,
  g: number,
  m: THREE.Material,
  radius: number,
  length: number,
  axis: 'x' | 'y' | 'z',
  x: number,
  y: number,
  z: number,
  segments = 14,
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(radius, radius, length, segments);
  if (axis === 'x') geo.rotateZ(Math.PI / 2);
  if (axis === 'z') geo.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, g + y, z);
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}

/** Adds a (squashed) sphere for rounded shapes. */
export function addBlob(
  group: THREE.Object3D,
  g: number,
  m: THREE.Material,
  sx: number,
  sy: number,
  sz: number,
  x: number,
  y: number,
  z: number,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), m);
  mesh.scale.set(sx, sy, sz);
  mesh.position.set(x, g + y, z);
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}

/** Per-frame animation hook a model may expose (horse legs, siren lights). */
export interface AnimState {
  occupied: boolean;
  siren: boolean;
}
export type ModelAnimator = (time: number, speed: number, state: AnimState) => void;

export function setAnimator(obj: THREE.Object3D, fn: ModelAnimator): void {
  obj.userData['animate'] = fn;
}

export function getAnimator(obj: THREE.Object3D): ModelAnimator | undefined {
  const fn = obj.userData['animate'];
  return typeof fn === 'function' ? (fn as ModelAnimator) : undefined;
}
